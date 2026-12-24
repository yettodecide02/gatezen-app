const fs = require("fs");
const path = require("path");
const {
  withAndroidManifest,
  withAppBuildGradle,
  withDangerousMod,
  withMainActivity,
  withMainApplication,
} = require("@expo/config-plugins");

const FCM_DEP = 'implementation("com.google.firebase:firebase-messaging:24.0.1")';

function ensurePermission(manifest, permissionName) {
  if (!manifest.manifest["uses-permission"]) {
    manifest.manifest["uses-permission"] = [];
  }
  const perms = manifest.manifest["uses-permission"];
  const exists = perms.some(
    (p) => p?.$?.["android:name"] === permissionName,
  );
  if (!exists) {
    perms.push({ $: { "android:name": permissionName } });
  }
}

function findMainActivityFile(androidRoot) {
  const javaRoot = path.join(androidRoot, "app", "src", "main", "java");
  if (!fs.existsSync(javaRoot)) return null;

  const stack = [javaRoot];
  while (stack.length > 0) {
    const dir = stack.pop();
    const entries = fs.readdirSync(dir, { withFileTypes: true });
    for (const entry of entries) {
      const fullPath = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        stack.push(fullPath);
      } else if (entry.name === "MainActivity.kt") {
        return fullPath;
      }
    }
  }
  return null;
}

function detectPackageName(mainActivityPath, fallbackPkg) {
  if (mainActivityPath && fs.existsSync(mainActivityPath)) {
    const src = fs.readFileSync(mainActivityPath, "utf8");
    const match = src.match(/^\s*package\s+([a-zA-Z0-9_.]+)/m);
    if (match?.[1]) return match[1];
  }
  return fallbackPkg || "com.cgate.app";
}

function buildIntercomCallHelperKt(pkg) {
  return `package ${pkg}

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.media.AudioAttributes
import android.media.RingtoneManager
import android.net.Uri
import android.os.Build
import android.os.PowerManager
import android.provider.Settings
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat

object IntercomCallHelper {
  const val CHANNEL_ID = "intercom_calls"
  const val MISSED_CHANNEL_ID = "default"
  const val NOTIFICATION_ID = 41001
  const val MISSED_NOTIFICATION_ID = 41004
  const val ACTION_DECLINE_CALL = "${pkg}.ACTION_DECLINE_INTERCOM_CALL"
  const val EXTRA_CALL_ID = "callId"

  private const val PREFS_NAME = "intercom_call_prefs"
  private const val KEY_ACTIVE_CALL_ID = "active_call_id"
  private const val KEY_ACTIVE_CALL_AT = "active_call_at"
  private const val TAG_PREFIX = "intercom_"

  @Volatile
  var isJsInCall: Boolean = false

  @Volatile
  var jsActiveCallId: String? = null

  fun isBusyWithAnotherCall(context: Context, incomingCallId: String): Boolean {
    if (isJsInCall && jsActiveCallId != incomingCallId) {
      return true
    }
    val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
    val activeId = prefs.getString(KEY_ACTIVE_CALL_ID, null)
    val activeAt = prefs.getLong(KEY_ACTIVE_CALL_AT, 0L)
    return !activeId.isNullOrBlank() &&
      activeId != incomingCallId &&
      (System.currentTimeMillis() - activeAt) < 40_000L
  }

  fun ensureCallChannel(context: Context) {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return
    val manager = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
    if (manager.getNotificationChannel(CHANNEL_ID) != null) return

    val soundUri = resolveRingtoneUri(context)
    val audioAttributes = AudioAttributes.Builder()
      .setUsage(AudioAttributes.USAGE_NOTIFICATION_RINGTONE)
      .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
      .build()

    val channel = NotificationChannel(
      CHANNEL_ID,
      "Incoming Intercom Calls",
      NotificationManager.IMPORTANCE_HIGH
    ).apply {
      description = "Ringtone and alerts for incoming gate & resident intercom calls"
      setSound(soundUri, audioAttributes)
      enableVibration(true)
      vibrationPattern = longArrayOf(0L, 800L, 500L, 800L, 500L, 800L, 500L, 800L)
      lockscreenVisibility = Notification.VISIBILITY_PUBLIC
      setBypassDnd(true)
    }
    manager.createNotificationChannel(channel)
  }

  private fun resolveRingtoneUri(context: Context): Uri {
    val rawId = context.resources.getIdentifier("ring", "raw", context.packageName)
    if (rawId != 0) {
      return Uri.parse("android.resource://\${context.packageName}/raw/ring")
    }
    return RingtoneManager.getDefaultUri(RingtoneManager.TYPE_RINGTONE)
  }

  private fun resolveSmallIcon(context: Context): Int {
    try {
      val ai = context.packageManager.getApplicationInfo(
        context.packageName,
        PackageManager.GET_META_DATA
      )
      val meta = ai.metaData
      if (meta != null && meta.containsKey("expo.modules.notifications.default_notification_icon")) {
        val id = meta.getInt("expo.modules.notifications.default_notification_icon")
        if (id != 0) return id
      }
    } catch (_: Exception) {}
    return context.applicationInfo.icon
  }

  private fun buildCallUri(
    callId: String,
    callType: String,
    callerId: String,
    callerName: String,
    callerUnit: String,
    callerBlock: String,
    sentAt: String,
    autoAccept: Boolean
  ): Uri {
    val builder = Uri.Builder()
      .scheme("gatezenapp")
      .authority("intercom")
      .appendPath("call")
      .appendQueryParameter("mode", "incoming")
      .appendQueryParameter("callId", callId)
      .appendQueryParameter("callType", callType)
      .appendQueryParameter("peerId", callerId)
      .appendQueryParameter("peerName", callerName)
      .appendQueryParameter("peerUnit", callerUnit)
      .appendQueryParameter("peerBlock", callerBlock)
      .appendQueryParameter("sentAt", sentAt)
    if (autoAccept) {
      builder.appendQueryParameter("autoAccept", "1")
    }
    return builder.build()
  }

  private fun buildLaunchIntent(context: Context, uri: Uri): Intent {
    return Intent(Intent.ACTION_VIEW, uri).apply {
      setPackage(context.packageName)
      addFlags(
        Intent.FLAG_ACTIVITY_NEW_TASK or
          Intent.FLAG_ACTIVITY_CLEAR_TOP or
          Intent.FLAG_ACTIVITY_SINGLE_TOP
      )
    }
  }

  fun showIncomingCallNotification(
    context: Context,
    callId: String,
    callType: String,
    callerId: String,
    callerName: String,
    callerUnit: String,
    callerBlock: String,
    sentAt: String
  ) {
    ensureCallChannel(context)

    context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
      .edit()
      .putString(KEY_ACTIVE_CALL_ID, callId)
      .putLong(KEY_ACTIVE_CALL_AT, System.currentTimeMillis())
      .apply()

    val openUri = buildCallUri(
      callId, callType, callerId, callerName, callerUnit, callerBlock, sentAt, false
    )
    val answerUri = buildCallUri(
      callId, callType, callerId, callerName, callerUnit, callerBlock, sentAt, true
    )

    val piFlags = PendingIntent.FLAG_UPDATE_CURRENT or
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) PendingIntent.FLAG_IMMUTABLE else 0

    val contentPendingIntent = PendingIntent.getActivity(
      context,
      41001,
      buildLaunchIntent(context, openUri),
      piFlags
    )
    val answerPendingIntent = PendingIntent.getActivity(
      context,
      41002,
      buildLaunchIntent(context, answerUri),
      piFlags
    )

    val declineIntent = Intent(context, IntercomCallReceiver::class.java).apply {
      action = ACTION_DECLINE_CALL
      putExtra(EXTRA_CALL_ID, callId)
    }
    val declinePendingIntent = PendingIntent.getBroadcast(
      context,
      41003,
      declineIntent,
      piFlags
    )

    val locationParts = mutableListOf<String>()
    if (callerBlock.isNotBlank()) locationParts.add("Block $callerBlock")
    if (callerUnit.isNotBlank()) locationParts.add("Unit $callerUnit")
    val bodyText = if (locationParts.isNotEmpty()) {
      "$callerName (\${locationParts.joinToString(" · ")})"
    } else {
      callerName.ifBlank { "Incoming Intercom Call" }
    }

    val builder = NotificationCompat.Builder(context, CHANNEL_ID)
      .setSmallIcon(resolveSmallIcon(context))
      .setContentTitle("Incoming Intercom Call")
      .setContentText(bodyText)
      .setCategory(NotificationCompat.CATEGORY_CALL)
      .setPriority(NotificationCompat.PRIORITY_MAX)
      .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
      .setOngoing(true)
      .setAutoCancel(true)
      .setTimeoutAfter(35_000L)
      .setContentIntent(contentPendingIntent)
      .setFullScreenIntent(contentPendingIntent, true)
      .addAction(0, "Answer", answerPendingIntent)
      .addAction(0, "Decline", declinePendingIntent)

    val notification = builder.build().apply {
      flags = flags or Notification.FLAG_INSISTENT
    }

    wakeScreenBriefly(context)

    try {
      NotificationManagerCompat.from(context).notify(
        "$TAG_PREFIX$callId",
        NOTIFICATION_ID,
        notification
      )
    } catch (_: SecurityException) {
      // POST_NOTIFICATIONS not granted
    }

    // On Android 10+, setFullScreenIntent only launches an Activity when the
    // screen is locked. When the screen is unlocked and the app is backgrounded
    // or killed, directly launch the call screen if overlay permission is granted.
    val canDirectLaunch =
      Build.VERSION.SDK_INT < Build.VERSION_CODES.Q ||
        (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M && Settings.canDrawOverlays(context))
    if (canDirectLaunch) {
      try {
        context.startActivity(buildLaunchIntent(context, openUri))
      } catch (_: Exception) {}
    }
  }

  fun cancelIncomingCallNotification(context: Context, callId: String?) {
    val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
    val activeId = prefs.getString(KEY_ACTIVE_CALL_ID, null)
    val targetId = callId?.takeIf { it.isNotBlank() } ?: activeId
    val nm = NotificationManagerCompat.from(context)
    if (!targetId.isNullOrBlank()) {
      nm.cancel("$TAG_PREFIX$targetId", NOTIFICATION_ID)
    }
    if (callId.isNullOrBlank() || callId == activeId) {
      prefs.edit().remove(KEY_ACTIVE_CALL_ID).remove(KEY_ACTIVE_CALL_AT).apply()
    }
  }

  fun showMissedCallNotification(context: Context, title: String, body: String, callId: String?) {
    cancelIncomingCallNotification(context, callId)

    val launchIntent = context.packageManager.getLaunchIntentForPackage(context.packageName)?.apply {
      addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP)
    }
    val piFlags = PendingIntent.FLAG_UPDATE_CURRENT or
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) PendingIntent.FLAG_IMMUTABLE else 0
    val contentIntent = launchIntent?.let {
      PendingIntent.getActivity(context, 41005, it, piFlags)
    }

    val notification = NotificationCompat.Builder(context, MISSED_CHANNEL_ID)
      .setSmallIcon(resolveSmallIcon(context))
      .setContentTitle(title.ifBlank { "Missed Call" })
      .setContentText(body.ifBlank { "Intercom call was cancelled" })
      .setPriority(NotificationCompat.PRIORITY_HIGH)
      .setAutoCancel(true)
      .apply {
        if (contentIntent != null) setContentIntent(contentIntent)
      }
      .build()

    try {
      NotificationManagerCompat.from(context).notify(
        "missed_\${callId ?: System.currentTimeMillis()}",
        MISSED_NOTIFICATION_ID,
        notification
      )
    } catch (_: SecurityException) {}
  }

  @Suppress("DEPRECATION")
  private fun wakeScreenBriefly(context: Context) {
    try {
      val pm = context.getSystemService(Context.POWER_SERVICE) as PowerManager
      if (!pm.isInteractive) {
        val wl = pm.newWakeLock(
          PowerManager.SCREEN_BRIGHT_WAKE_LOCK or PowerManager.ACQUIRE_CAUSES_WAKEUP,
          "${pkg}:IntercomCallWake"
        )
        wl.acquire(4_000L)
      }
    } catch (_: Exception) {}
  }
}
`;
}

function buildIntercomCallReceiverKt(pkg) {
  return `package ${pkg}

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent

class IntercomCallReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent?) {
    if (intent?.action == IntercomCallHelper.ACTION_DECLINE_CALL) {
      val callId = intent.getStringExtra(IntercomCallHelper.EXTRA_CALL_ID)
      IntercomCallHelper.cancelIncomingCallNotification(context, callId)
    }
  }
}
`;
}

function buildIntercomStateModuleKt(pkg) {
  return `package ${pkg}

import android.app.NotificationManager
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.provider.Settings
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod

class IntercomStateModule(reactContext: ReactApplicationContext) :
  ReactContextBaseJavaModule(reactContext) {
  override fun getName(): String = "IntercomState"

  @ReactMethod
  fun setInCall(inCall: Boolean, callId: String?) {
    IntercomCallHelper.isJsInCall = inCall
    IntercomCallHelper.jsActiveCallId = if (inCall) callId else null
  }

  @ReactMethod
  fun getCallDisplayPermissions(promise: Promise) {
    try {
      val ctx = reactApplicationContext
      val canDrawOverlays = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
        Settings.canDrawOverlays(ctx)
      } else {
        true
      }
      val canUseFullScreenIntent = if (Build.VERSION.SDK_INT >= 34) {
        val nm = ctx.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
        nm.canUseFullScreenIntent()
      } else {
        true
      }
      val result = Arguments.createMap().apply {
        putBoolean("canDrawOverlays", canDrawOverlays)
        putBoolean("canUseFullScreenIntent", canUseFullScreenIntent)
        putInt("sdkInt", Build.VERSION.SDK_INT)
      }
      promise.resolve(result)
    } catch (e: Exception) {
      promise.reject("ERR_CALL_PERMISSIONS", e)
    }
  }

  @ReactMethod
  fun openOverlaySettings() {
    val ctx = reactApplicationContext
    val intent = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
      Intent(
        Settings.ACTION_MANAGE_OVERLAY_PERMISSION,
        Uri.parse("package:\${ctx.packageName}")
      )
    } else {
      Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:\${ctx.packageName}"))
    }
    intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
    ctx.startActivity(intent)
  }

  @ReactMethod
  fun openFullScreenIntentSettings() {
    val ctx = reactApplicationContext
    val intent = if (Build.VERSION.SDK_INT >= 34) {
      Intent(
        Settings.ACTION_MANAGE_APP_USE_FULL_SCREEN_INTENT,
        Uri.parse("package:\${ctx.packageName}")
      )
    } else {
      Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:\${ctx.packageName}"))
    }
    intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
    ctx.startActivity(intent)
  }
}
`;
}

function buildIntercomStatePackageKt(pkg) {
  return `package ${pkg}

import com.facebook.react.ReactPackage
import com.facebook.react.bridge.NativeModule
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.uimanager.ViewManager

class IntercomStatePackage : ReactPackage {
  override fun createNativeModules(reactContext: ReactApplicationContext): List<NativeModule> =
    listOf(IntercomStateModule(reactContext))

  override fun createViewManagers(reactContext: ReactApplicationContext): List<ViewManager<*, *>> =
    emptyList()
}
`;
}

function buildIntercomFirebaseMessagingServiceKt(pkg) {
  return `package ${pkg}

import android.app.ActivityManager
import android.content.Context
import android.os.PowerManager
import com.google.firebase.messaging.RemoteMessage
import expo.modules.notifications.service.ExpoFirebaseMessagingService
import org.json.JSONObject

class IntercomFirebaseMessagingService : ExpoFirebaseMessagingService() {

  override fun onMessageReceived(remoteMessage: RemoteMessage) {
    val bodyStr = remoteMessage.data["body"]
    if (!bodyStr.isNullOrBlank()) {
      try {
        val payload = JSONObject(bodyStr)
        val type = payload.optString("type", "")
        if (type == "INTERCOM_CALL") {
          val sentAtStr = payload.optString("sentAt", "")
          val sentAtMs = sentAtStr.toLongOrNull() ?: 0L
          if (sentAtMs > 0L && System.currentTimeMillis() - sentAtMs > 45_000L) {
            return
          }
          val callId = payload.optString("callId", "")
          val callType = payload.optString("callType", "R2G")
          val callerId = payload.optString("callerId", "")
          val callerName = payload.optString("callerName", "Unknown")
          val callerUnit = payload.optString("callerUnit", "")
          val callerBlock = payload.optString("callerBlock", "")
          if (callId.isNotBlank() && callerId.isNotBlank()) {
            if (IntercomCallHelper.isBusyWithAnotherCall(this, callId)) {
              if (!isAppInForeground(this)) {
                IntercomCallHelper.showMissedCallNotification(
                  this,
                  "Missed Intercom Call",
                  "$callerName tried calling while you were busy",
                  callId
                )
                return
              }
              super.onMessageReceived(remoteMessage)
              return
            }
            if (isAppInForeground(this)) {
              super.onMessageReceived(remoteMessage)
              return
            }
            IntercomCallHelper.showIncomingCallNotification(
              this,
              callId = callId,
              callType = callType,
              callerId = callerId,
              callerName = callerName,
              callerUnit = callerUnit,
              callerBlock = callerBlock,
              sentAt = sentAtStr.ifBlank { System.currentTimeMillis().toString() }
            )
            return
          }
        } else if (type == "INTERCOM_CALL_CANCELLED") {
          val callId = payload.optString("callId", "")
          IntercomCallHelper.cancelIncomingCallNotification(this, callId)
          if (!isAppInForeground(this)) {
            val title = remoteMessage.data["title"] ?: "Missed Call"
            val body = remoteMessage.data["message"] ?: "Caller cancelled the call"
            IntercomCallHelper.showMissedCallNotification(this, title, body, callId)
            return
          }
        }
      } catch (_: Exception) {
        // Not a JSON intercom payload — fall through to default Expo handling
      }
    }
    super.onMessageReceived(remoteMessage)
  }

  private fun isAppInForeground(context: Context): Boolean {
    val pm = context.getSystemService(Context.POWER_SERVICE) as? PowerManager
    if (pm != null && !pm.isInteractive) return false
    val appProcessInfo = ActivityManager.RunningAppProcessInfo()
    ActivityManager.getMyMemoryState(appProcessInfo)
    return appProcessInfo.importance == ActivityManager.RunningAppProcessInfo.IMPORTANCE_FOREGROUND
  }
}
`;
}

function patchMainActivity(contents) {
  let updated = contents;

  if (!updated.includes("import android.content.Intent")) {
    updated = updated.replace(
      "import android.os.Bundle",
      "import android.content.Intent\nimport android.os.Bundle",
    );
  }

  if (!updated.includes("handleIntercomIntent(")) {
    updated = updated.replace(
      "super.onCreate(null)",
      "super.onCreate(null)\n    handleIntercomIntent(intent)",
    );

    const helperMethods = `
  override fun onNewIntent(intent: Intent) {
    setIntent(intent)
    handleIntercomIntent(intent)
    super.onNewIntent(intent)
  }

  private fun handleIntercomIntent(intent: Intent?) {
    val data = intent?.data
    val isIntercom = data?.scheme == "gatezenapp" && data.host == "intercom"
    if (isIntercom) {
      val callId = data?.getQueryParameter("callId")
      IntercomCallHelper.cancelIncomingCallNotification(this, callId)
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O_MR1) {
        setShowWhenLocked(true)
        setTurnScreenOn(true)
      }
    } else if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O_MR1) {
      setShowWhenLocked(false)
      setTurnScreenOn(false)
    }
  }
`;
    const lastBrace = updated.lastIndexOf("}");
    if (lastBrace !== -1) {
      updated =
        updated.slice(0, lastBrace) + helperMethods + updated.slice(lastBrace);
    }
  }

  return updated;
}

function patchMainApplication(contents) {
  if (contents.includes("IntercomStatePackage()")) return contents;
  return contents.replace(
    "PackageList(this).packages.apply {",
    "PackageList(this).packages.apply {\n              add(IntercomStatePackage())",
  );
}

function syncKotlinFiles(androidRoot, fallbackPkg) {
  const mainActivityPath = findMainActivityFile(androidRoot);
  const pkg = detectPackageName(mainActivityPath, fallbackPkg);
  const targetDir = mainActivityPath
    ? path.dirname(mainActivityPath)
    : path.join(androidRoot, "app", "src", "main", "java", ...pkg.split("."));

  fs.mkdirSync(targetDir, { recursive: true });
  fs.writeFileSync(
    path.join(targetDir, "IntercomCallHelper.kt"),
    buildIntercomCallHelperKt(pkg),
  );
  fs.writeFileSync(
    path.join(targetDir, "IntercomCallReceiver.kt"),
    buildIntercomCallReceiverKt(pkg),
  );
  fs.writeFileSync(
    path.join(targetDir, "IntercomFirebaseMessagingService.kt"),
    buildIntercomFirebaseMessagingServiceKt(pkg),
  );
  fs.writeFileSync(
    path.join(targetDir, "IntercomStateModule.kt"),
    buildIntercomStateModuleKt(pkg),
  );
  fs.writeFileSync(
    path.join(targetDir, "IntercomStatePackage.kt"),
    buildIntercomStatePackageKt(pkg),
  );
}

const withIntercomCallNotifications = (config) => {
  config = withAndroidManifest(config, (cfg) => {
    const manifest = cfg.modResults;
    ensurePermission(manifest, "android.permission.WAKE_LOCK");
    ensurePermission(manifest, "android.permission.USE_FULL_SCREEN_INTENT");
    ensurePermission(manifest, "android.permission.SYSTEM_ALERT_WINDOW");
    ensurePermission(manifest, "android.permission.VIBRATE");
    ensurePermission(manifest, "android.permission.MODIFY_AUDIO_SETTINGS");

    const app = manifest.manifest.application?.[0];
    if (app) {
      if (!app.service) app.service = [];
      const hasService = app.service.some(
        (s) => s?.$?.["android:name"] === ".IntercomFirebaseMessagingService",
      );
      if (!hasService) {
        app.service.push({
          $: {
            "android:name": ".IntercomFirebaseMessagingService",
            "android:exported": "false",
          },
          "intent-filter": [
            {
              $: { "android:priority": "10" },
              action: [{ $: { "android:name": "com.google.firebase.MESSAGING_EVENT" } }],
            },
          ],
        });
      }

      if (!app.receiver) app.receiver = [];
      const hasReceiver = app.receiver.some(
        (r) => r?.$?.["android:name"] === ".IntercomCallReceiver",
      );
      if (!hasReceiver) {
        app.receiver.push({
          $: {
            "android:name": ".IntercomCallReceiver",
            "android:enabled": "true",
            "android:exported": "false",
          },
        });
      }
    }
    return cfg;
  });

  config = withAppBuildGradle(config, (cfg) => {
    if (!cfg.modResults.contents.includes("com.google.firebase:firebase-messaging")) {
      cfg.modResults.contents = cfg.modResults.contents.replace(
        "dependencies {",
        `dependencies {\n    ${FCM_DEP}`,
      );
    }
    return cfg;
  });

  config = withMainActivity(config, (cfg) => {
    cfg.modResults.contents = patchMainActivity(cfg.modResults.contents);
    return cfg;
  });

  config = withMainApplication(config, (cfg) => {
    cfg.modResults.contents = patchMainApplication(cfg.modResults.contents);
    return cfg;
  });

  config = withDangerousMod(config, [
    "android",
    async (cfg) => {
      syncKotlinFiles(cfg.modRequest.platformProjectRoot, cfg.android?.package);
      return cfg;
    },
  ]);

  return config;
};

withIntercomCallNotifications.syncKotlinFiles = syncKotlinFiles;
module.exports = withIntercomCallNotifications;
