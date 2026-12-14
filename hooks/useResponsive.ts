import { useMemo } from "react";
import { useWindowDimensions } from "react-native";

/**
 * Reactive responsive layout utilities driven by useWindowDimensions().
 * Adapts automatically to compact phones (<= 360dp), standard phones,
 * foldables, landscape orientation, and tablets (>= 600dp).
 */
export function useResponsive() {
  const { width, height } = useWindowDimensions();

  return useMemo(() => {
    const shortestSide = Math.min(width, height);
    const isCompact = width < 375;
    const isNarrow = width < 350;
    const isTablet = width >= 600;
    const isLargeTablet = width >= 900;
    const isLandscape = width > height;

    const horizontalPadding = isNarrow ? 12 : isCompact ? 14 : isTablet ? 28 : 18;
    const contentMaxWidth = isLargeTablet ? 880 : isTablet ? 720 : undefined;
    const modalMaxWidth = isTablet ? 520 : undefined;
    const authMaxWidth = isTablet ? 460 : 440;

    // Responsive column counts that adapt cleanly across screen shapes
    const statColumns = isLargeTablet ? 4 : isTablet || isLandscape ? 4 : 2;
    const quickTileColumns = isLargeTablet ? 4 : isTablet ? 3 : isCompact ? 2 : 3;
    const actionColumns = isLargeTablet ? 4 : isTablet || isLandscape ? 3 : 2;

    const effectiveContentWidth = contentMaxWidth
      ? Math.min(width, contentMaxWidth) - horizontalPadding * 2
      : width - horizontalPadding * 2;

    /**
     * Exact pixel width for a flexWrap grid cell so N columns never
     * accidentally wrap to N-1 on narrow or odd-width screens.
     */
    const getGridItemWidth = (
      columns: number,
      gap = 10,
      containerWidth = effectiveContentWidth,
    ) => {
      const safeCols = Math.max(1, columns);
      const totalGap = gap * (safeCols - 1);
      return Math.floor((containerWidth - totalGap) / safeCols);
    };

    const scaleFont = (size: number) => {
      if (isNarrow) return Math.round(size * 0.92);
      if (isTablet && shortestSide >= 600) return Math.round(size * 1.04);
      return size;
    };

    return {
      width,
      height,
      shortestSide,
      isCompact,
      isNarrow,
      isTablet,
      isLargeTablet,
      isLandscape,
      horizontalPadding,
      contentMaxWidth,
      modalMaxWidth,
      authMaxWidth,
      statColumns,
      quickTileColumns,
      actionColumns,
      effectiveContentWidth,
      getGridItemWidth,
      scaleFont,
    };
  }, [width, height]);
}
