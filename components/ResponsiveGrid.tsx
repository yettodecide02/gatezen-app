import React, { useState } from "react";
import { View, type LayoutChangeEvent, type ViewStyle } from "react-native";

interface ResponsiveGridProps {
  columns: number;
  gap?: number;
  style?: ViewStyle;
  children:
    | React.ReactNode
    | ((itemWidth: number) => React.ReactNode);
}

/**
 * Measures its exact inner layout width so multi-column cards never wrap
 * unexpectedly due to parent padding, borders, or Android subpixel rounding.
 * Wraps each child in an explicit width container so Pressable function styles
 * and custom card components all preserve their own styling untouched.
 */
export default function ResponsiveGrid({
  columns,
  gap = 10,
  style,
  children,
}: ResponsiveGridProps) {
  const [width, setWidth] = useState(0);

  const onLayout = (e: LayoutChangeEvent) => {
    const w = e.nativeEvent.layout.width;
    if (Math.abs(w - width) > 0.5) {
      setWidth(w);
    }
  };

  const safeCols = Math.max(1, columns);
  const itemWidth =
    width > 0
      ? Math.floor((width - gap * (safeCols - 1) - 1) / safeCols)
      : undefined;

  const cellStyle: ViewStyle = itemWidth
    ? { width: itemWidth }
    : { flexBasis: `${Math.floor(100 / safeCols) - 3}%`, flexGrow: 0 };

  const renderContent = () => {
    if (typeof children === "function") {
      return itemWidth ? children(itemWidth) : null;
    }
    return React.Children.map(children, (child, index) => {
      if (!React.isValidElement(child)) return child;
      return (
        <View key={child.key ?? index} style={cellStyle}>
          {child}
        </View>
      );
    });
  };

  return (
    <View
      onLayout={onLayout}
      style={[
        {
          flexDirection: "row",
          flexWrap: "wrap",
          gap,
          width: "100%",
        },
        style,
      ]}
    >
      {renderContent()}
    </View>
  );
}
