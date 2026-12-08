export default {
    computed: {
        device() {
            return this.$store.getters.device || "desktop";
        },
        viewportWidth() {
            return this.$store.getters.viewportWidth || 1280;
        },
        isMobile() {
            return this.viewportWidth < 768;
        },
        isTablet() {
            return this.viewportWidth >= 768 && this.viewportWidth < 1024;
        },
        isCompact() {
            return this.viewportWidth < 1024;
        },
        isNarrowDesktop() {
            return this.viewportWidth < 1200;
        },
        paginationLayout() {
            if (this.viewportWidth < 600) {
                return "prev, pager, next";
            }
            if (this.viewportWidth < 1024) {
                return "total, prev, pager, next";
            }
            return "total, sizes, prev, pager, next, jumper";
        },
        compactPaginationLayout() {
            if (this.viewportWidth < 600) {
                return "prev, pager, next";
            }
            if (this.viewportWidth < 1200) {
                return "total, prev, pager, next";
            }
            return "total, prev, pager, next, jumper";
        },
    },
    methods: {
        responsiveTabPosition(desktopPosition = "left", breakpoint = 1024) {
            return this.viewportWidth < breakpoint ? "top" : desktopPosition;
        },
    },
};
