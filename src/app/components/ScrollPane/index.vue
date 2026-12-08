<template>
    <div class="scroll-container" ref="scrollContainer" @wheel="handleScroll">
        <div class="scroll-wrapper" ref="scrollWrapper">
            <slot></slot>
        </div>
    </div>
</template>
<script>
const padding = 15; // tag's padding
// Scroll bar for interface Tags
// Example ./src/app/views/layout/components/TagsView.vue
export default {
    name: "scrollPane",
    methods: {
        handleScroll(e) {
            const $container = this.$refs.scrollContainer;
            if (!$container || $container.scrollWidth <= $container.clientWidth) {
                return;
            }
            if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
                e.preventDefault();
                $container.scrollLeft += e.deltaY;
            }
        },
        moveToTarget($target) {
            const $container = this.$refs.scrollContainer;
            if (!$container || !$target) {
                return;
            }
            const containerWidth = $container.clientWidth;
            const targetLeft = $target.offsetLeft;
            const targetWidth = $target.offsetWidth;

            if (targetLeft < $container.scrollLeft) {
                $container.scrollLeft = Math.max(0, targetLeft - padding);
            } else if (targetLeft + targetWidth > $container.scrollLeft + containerWidth) {
                $container.scrollLeft = targetLeft - containerWidth + targetWidth + padding;
            }
        }
    }
};
</script>
<style rel="stylesheet/scss" lang="scss" scoped>
.scroll-container {
    white-space: nowrap;
    position: relative;
    overflow-x: auto;
    overflow-y: hidden;
    -webkit-overflow-scrolling: touch;
    scrollbar-width: none;
    width: 100%;

    &::-webkit-scrollbar {
        display: none;
    }

    .scroll-wrapper {
        display: inline-flex;
        align-items: center;
        min-height: 100%;
    }
}
</style>
