<template>
    <div class="scroll-container" ref="scrollContainer">
        <div class="scroll-wrapper" ref="scrollWrapper">
            <slot></slot>
        </div>
    </div>
</template>
<script>
// Scroll bar for interface sidebar
// Example ./src/app/views/layout/components/Sidebar/index.vue:
export default {
    name: "scrollBar",
};
</script>
<style rel="stylesheet/scss" lang="scss" scoped>
.scroll-container {
    position: relative;
    width: 100%;
    height: 100%;
    overflow-y: auto;
    overflow-x: hidden;
    -webkit-overflow-scrolling: touch;
    scrollbar-width: thin;
}

.scroll-wrapper {
    position: relative;
    width: 100%;
    min-height: 100%;
}
</style>
