/**
 * Modular ECharts 5.5.0 entry point (tree-shakeable, avoids importing full echarts bundle).
 * Registers core charts, components, renderers, and the inline "macarons" theme.
 */
import * as echarts from "echarts/core";
import { BarChart, PieChart, ScatterChart, LineChart, BoxplotChart, CustomChart, HeatmapChart, TreeChart } from "echarts/charts";
import {
    GridComponent,
    TooltipComponent,
    LegendComponent,
    TitleComponent,
    ToolboxComponent,
    BrushComponent,
    DataZoomComponent,
    VisualMapComponent,
    MarkLineComponent,
    MarkPointComponent,
    MarkAreaComponent
} from "echarts/components";
import { CanvasRenderer, SVGRenderer } from "echarts/renderers";

echarts.use([
    BarChart,
    PieChart,
    ScatterChart,
    LineChart,
    BoxplotChart,
    CustomChart,
    HeatmapChart,
    TreeChart,
    GridComponent,
    TooltipComponent,
    LegendComponent,
    TitleComponent,
    ToolboxComponent,
    BrushComponent,
    DataZoomComponent,
    VisualMapComponent,
    MarkLineComponent,
    MarkPointComponent,
    MarkAreaComponent,
    CanvasRenderer,
    SVGRenderer
]);

var MACARONS_COLOR_PALETTE = [
    "#2ec7c9",
    "#b6a2de",
    "#5ab1ef",
    "#ffb980",
    "#d87a80",
    "#8d98b3",
    "#e5cf0d",
    "#97b552",
    "#95706d",
    "#dc69aa",
    "#07a2a4",
    "#9a7fd1",
    "#588dd5",
    "#f5994e",
    "#c05050",
    "#59678c",
    "#c9ab00",
    "#7eb00a",
    "#6f5553",
    "#c14089"
];

var MACARONS_THEME = {
    color: MACARONS_COLOR_PALETTE,
    title: {
        textStyle: {
            fontWeight: "normal",
            color: "#008acd"
        }
    },
    visualMap: {
        itemWidth: 15,
        color: ["#5ab1ef", "#e0ffff"]
    },
    toolbox: {
        iconStyle: {
            borderColor: MACARONS_COLOR_PALETTE[0]
        }
    },
    tooltip: {
        borderWidth: 0,
        backgroundColor: "rgba(50,50,50,0.5)",
        textStyle: {
            color: "#FFF"
        },
        axisPointer: {
            type: "line",
            lineStyle: {
                color: "#008acd"
            },
            crossStyle: {
                color: "#008acd"
            },
            shadowStyle: {
                color: "rgba(200,200,200,0.2)"
            }
        }
    },
    dataZoom: {
        dataBackgroundColor: "#efefff",
        fillerColor: "rgba(182,162,222,0.2)",
        handleColor: "#008acd"
    },
    grid: {
        borderColor: "#eee"
    },
    categoryAxis: {
        axisLine: {
            lineStyle: {
                color: "#008acd"
            }
        },
        splitLine: {
            lineStyle: {
                color: ["#eee"]
            }
        }
    },
    valueAxis: {
        axisLine: {
            lineStyle: {
                color: "#008acd"
            }
        },
        splitArea: {
            show: true,
            areaStyle: {
                color: ["rgba(250,250,250,0.1)", "rgba(200,200,200,0.1)"]
            }
        },
        splitLine: {
            lineStyle: {
                color: ["#eee"]
            }
        }
    },
    line: {
        smooth: true,
        symbol: "emptyCircle",
        symbolSize: 3
    },
    scatter: {
        symbol: "circle",
        symbolSize: 4
    }
};

echarts.registerTheme("macarons", MACARONS_THEME);

export const PANDORA_PALETTE = [
    "#2563eb",
    "#dc2626",
    "#059669",
    "#d97706",
    "#7c3aed",
    "#0891b2",
    "#db2777",
    "#4f46e5",
    "#65a30d",
    "#ea580c",
    "#0d9488",
    "#64748b"
];

export default echarts;
