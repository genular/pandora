<template>
    <div :class="{'show':show}" class="header-search">
        <el-button
            type="primary"
            icon="el-icon-search"
            round
            class="search-icon"
            :aria-label="$t('components.HeaderSearch.toggle_search')"
            :title="$t('components.HeaderSearch.toggle_search')"
            @click.stop="click"
        ></el-button>

        <el-select ref="headerSearchSelect" 
            v-model="search" 
            :remote-method="querySearch" 
            filterable 
            default-first-option 
            remote 
            :placeholder="$t('components.HeaderSearch.placeholder')" 
            class="header-search-select" 
            @change="change">
                <el-option v-for="item in options" 
                    :key="item.item.path" 
                    :value="item.item" 
                    :label="item.item.title.join(' > ')" 
                    />
        </el-select>
    </div>
</template>
<script>
// fuse is a lightweight fuzzy-search module
// make search results more in line with expectations
import Fuse from 'fuse.js'

import path from 'path'
import { generateRouteTitle } from '@/utils/i18n'

export default {
    name: 'HeaderSearch',
    data() {
        return {
            search: '',
            options: [],
            searchPool: [],
            show: false,
            fuse: undefined
        }
    },
    computed: {
        routes() {
            return this.$store.getters.permission_routers
        }
    },
    watch: {
        routes: function () {
            this.searchPool = this.generateRoutes(this.routes)
        },
        '$i18n.locale': function () {
            this.searchPool = this.generateRoutes(this.routes)
        },
        searchPool(list) {
            this.initFuse(list)
        },
        show(value) {
            if (value) {
                document.body.addEventListener('click', this.close)
            } else {
                document.body.removeEventListener('click', this.close)
            }
        }
    },
    mounted() {
        this.searchPool = this.generateRoutes(this.routes)
    },
    beforeDestroy() {
        document.body.removeEventListener('click', this.close)
    },
    methods: {
        click() {
            this.show = !this.show
            if (this.show) {
                this.$refs.headerSearchSelect && this.$refs.headerSearchSelect.focus()
            }
        },
        close() {
            this.$refs.headerSearchSelect && this.$refs.headerSearchSelect.blur()
            this.options = []
            this.show = false
        },
        change(val) {
            this.$router.push(val.path)

            this.search = ''
            this.options = []

            this.$nextTick(() => {
                this.show = false
            });
        },
        initFuse(list) {
            this.fuse = new Fuse(list, {
                shouldSort: true,
                threshold: 0.4,
                location: 0,
                distance: 100,
                maxPatternLength: 32,
                minMatchCharLength: 1,
                keys: [{
                    name: 'title',
                    weight: 0.7
                }, {
                    name: 'path',
                    weight: 0.3
                }]
            })
        },
        generateRouteTitle: generateRouteTitle,
        // Filter out the routes that can be displayed in the sidebar
        // And generate the internationalized title
        generateRoutes: function (routes, basePath, prefixTitle) {
            var resolvedBase = typeof basePath === 'string' ? basePath : '/'
            var resolvedPrefix = Array.isArray(prefixTitle) ? prefixTitle : []
            var list = Array.isArray(routes) ? routes : []
            var res = []

            for (var i = 0; i < list.length; i++) {
                var router = list[i]
                // skip hidden router
                if (router.hidden) { continue }

                var data = {
                    path: path.resolve(resolvedBase, router.path),
                    title: resolvedPrefix.slice()
                }

                if (router.meta && router.meta.title) {
                    data.title = data.title.concat([this.generateRouteTitle(router.meta.title)])

                    if (router.redirect !== 'noRedirect') {
                        // only push the routes with title
                        // special case: need to exclude parent router without redirect
                        res.push(data)
                    }
                }

                // recursive child routes
                if (router.children) {
                    var tempRoutes = this.generateRoutes(router.children, data.path, data.title)
                    if (tempRoutes.length >= 1) {
                        res = res.concat(tempRoutes)
                    }
                }
            }

            return res
        },
        querySearch(query) {
            if (query !== '') {
                this.options = this.fuse.search(query)
            } else {
                this.options = []
            }
            console.log(this.options);
        }
    }
}

</script>
<style lang="scss" scoped>
.header-search {
    font-size: 0 !important;

    .search-icon {
        cursor: pointer;
        font-size: 18px;
        vertical-align: middle;
    }

    .header-search-select {
        font-size: 18px;
        transition: width 0.2s;
        width: 0;
        overflow: hidden;
        background: transparent;
        border-radius: 0;
        display: inline-block;
        vertical-align: middle;

        /deep/ .el-input__inner {
            border-radius: 0;
            border: 0;
            padding-left: 0;
            padding-right: 0;
            box-shadow: none !important;
            border-bottom: 1px solid #d9d9d9;
            vertical-align: middle;
        }
    }

    &.show {
        .header-search-select {
            width: 210px;
            max-width: 55vw;
            margin-left: 10px;
        }
    }
}

</style>
