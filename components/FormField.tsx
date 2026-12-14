/**
 * FormField — labeled input with focus highlight, icon, inline error, and password-toggle support.
 */
import React, { useState } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  type TextInputProps,
} from "react-native";
import { Feather } from "@expo/vector-icons";

interface FormFieldProps extends TextInputProps {
  label: string;
  icon?: React.ComponentProps<typeof Feather>["name"];
  error?: string;
  required?: boolean;
  rightIcon?: React.ComponentProps<typeof Feather>["name"];
  onRightIconPress?: () => void;
  /* Theme colours passed from parent */
  fieldBg: string;
  borderCol: string;
  textColor: string;
  iconColor: string;
  tint: string;
}

const FormField = React.forwardRef<TextInput, FormFieldProps>(
  function FormField(
    {
      label,
      icon,
      error,
      required,
      rightIcon,
      onRightIconPress,
      fieldBg,
      borderCol,
      textColor,
      iconColor,
      tint,
      onFocus,
      onBlur,
      ...inputProps
    }: FormFieldProps,
    ref,
  ) {
    const [focused, setFocused] = useState(false);
    const hasError = Boolean(error);
    const activeBorder = hasError ? "#EF4444" : focused ? tint : borderCol;
    const activeIcon = hasError ? "#EF4444" : focused ? tint : iconColor;

    return (
      <View style={styles.wrapper}>
        <View style={styles.labelRow}>
          <Text style={[styles.label, { color: textColor }]} numberOfLines={1}>
            {label}
            {required && <Text style={styles.star}> *</Text>}
          </Text>
        </View>

        <View
          style={[
            styles.field,
            {
              backgroundColor: fieldBg,
              borderColor: activeBorder,
            },
          ]}
        >
          {icon && (
            <Feather
              name={icon}
              size={18}
              color={activeIcon}
              style={styles.leftIcon}
            />
          )}
          <TextInput
            ref={ref}
            style={[styles.input, { color: textColor }]}
            placeholderTextColor={iconColor}
            selectionColor={tint}
            onFocus={(e) => {
              setFocused(true);
              onFocus?.(e);
            }}
            onBlur={(e) => {
              setFocused(false);
              onBlur?.(e);
            }}
            {...inputProps}
          />
          {rightIcon && (
            <TouchableOpacity
              onPress={onRightIconPress}
              style={styles.rightBtn}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <Feather name={rightIcon} size={18} color={iconColor} />
            </TouchableOpacity>
          )}
        </View>

        {hasError && (
          <View style={styles.errorRow}>
            <Feather name="alert-circle" size={12} color="#EF4444" />
            <Text style={styles.errorText}>{error}</Text>
          </View>
        )}
      </View>
    );
  },
);

export default FormField;

const styles = StyleSheet.create({
  wrapper: { marginBottom: 15 },
  labelRow: { flexDirection: "row", marginBottom: 6 },
  label: { fontSize: 13, fontWeight: "600", letterSpacing: 0.15 },
  star: { color: "#EF4444" },
  field: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1.5,
    borderRadius: 14,
    paddingHorizontal: 14,
    minHeight: 50,
  },
  leftIcon: { marginRight: 10, flexShrink: 0 },
  input: { flex: 1, minWidth: 0, paddingVertical: 12, fontSize: 15 },
  rightBtn: { padding: 6, marginLeft: 4, flexShrink: 0 },
  errorRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    marginTop: 5,
  },
  errorText: { fontSize: 12, color: "#EF4444", flex: 1 },
});
