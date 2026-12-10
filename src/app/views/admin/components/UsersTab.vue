<template>
    <div class="admin-users-tab">
        <!-- Registration Governance & Invite Codes Strip -->
        <div class="panel-card policy-card" v-loading="invitesLoading">
            <div class="panel-card__header">
                <div class="panel-card__title">
                    <i class="el-icon-key" aria-hidden="true"></i>
                    <span>{{ $t("views.admin.users.policy_title") }}</span>
                </div>
                <div class="header-actions">
                    <el-button size="mini" plain @click="showInvitesPanel = !showInvitesPanel">
                        {{ showInvitesPanel ? $t("views.admin.users.hide_invites") : $t("views.admin.users.manage_invites", { count: invites.length }) }}
                    </el-button>
                    <el-button size="mini" type="primary" icon="el-icon-plus" @click="openCreateInviteModal">
                        {{ $t("views.admin.users.new_invite") }}
                    </el-button>
                </div>
            </div>

            <div class="policy-toggles">
                <div class="policy-toggle-item">
                    <div class="policy-toggle-item__text">
                        <strong>{{ $t("views.admin.users.open_reg_title") }}</strong>
                        <span>{{ $t("views.admin.users.open_reg_desc") }}</span>
                    </div>
                    <el-switch v-model="regSettings.open_registration_enabled" @change="saveRegistrationSettings"></el-switch>
                </div>
                <div class="policy-toggle-item">
                    <div class="policy-toggle-item__text">
                        <strong>{{ $t("views.admin.users.bypass_title") }}</strong>
                        <span>{{ $t("views.admin.users.bypass_desc", { code: "atomiclab" }) }}</span>
                    </div>
                    <el-switch
                        v-model="regSettings.allow_atomiclab_bypass"
                        :disabled="!regSettings.open_registration_enabled"
                        @change="saveRegistrationSettings"
                    ></el-switch>
                </div>
            </div>

            <div v-if="showInvitesPanel" class="invites-table-wrap">
                <el-table :data="invites" size="mini" border style="width: 100%; margin-top: 12px;">
                    <el-table-column :label="$t('views.admin.users.col_invite_code')" min-width="165">
                        <template slot-scope="scope">
                            <div class="code-cell">
                                <code>{{ scope.row.code }}</code>
                                <help-tooltip :content="$t('views.admin.users.copy_code')" placement="top">
                                    <el-button
                                        type="text"
                                        size="mini"
                                        icon="el-icon-document-copy"
                                        :aria-label="$t('views.admin.users.copy_code')"
                                        @click="copyCode(scope.row.code)"
                                    ></el-button>
                                </help-tooltip>
                            </div>
                            <div v-if="scope.row.label" class="sub-muted">{{ scope.row.label }}</div>
                        </template>
                    </el-table-column>
                    <el-table-column :label="$t('views.admin.users.col_assigned_role')" width="145">
                        <template slot-scope="scope">
                            <span class="role-badge" :class="'is-' + roleMeta(scope.row.assign_account_type).tone">
                                {{ roleMeta(scope.row.assign_account_type).label }}
                            </span>
                        </template>
                    </el-table-column>
                    <el-table-column :label="$t('views.admin.users.col_usage')" width="110">
                        <template slot-scope="scope">
                            {{ scope.row.uses_count }} / {{ scope.row.max_uses === 0 ? "∞" : scope.row.max_uses }}
                        </template>
                    </el-table-column>
                    <el-table-column :label="$t('views.admin.users.col_expires')" width="145">
                        <template slot-scope="scope">
                            <span>{{ scope.row.expires_at || $t("views.admin.common.never") }}</span>
                        </template>
                    </el-table-column>
                    <el-table-column :label="$t('globals.common.status')" width="110">
                        <template slot-scope="scope">
                            <el-tag size="mini" :type="scope.row.is_active && !scope.row.is_expired ? 'success' : 'info'">
                                {{ scope.row.is_expired ? $t("views.admin.common.expired") : scope.row.is_active ? $t("globals.common.active") : $t("globals.common.disabled") }}
                            </el-tag>
                        </template>
                    </el-table-column>
                    <el-table-column :label="$t('globals.common.actions')" width="150" align="right">
                        <template slot-scope="scope">
                            <el-button size="mini" plain @click="toggleInvite(scope.row)">
                                {{ scope.row.is_active ? $t("views.admin.users.disable") : $t("views.admin.users.enable") }}
                            </el-button>
                            <el-button
                                size="mini"
                                type="danger"
                                plain
                                icon="el-icon-delete"
                                :aria-label="$t('views.admin.users.delete_invite_aria')"
                                @click="deleteInvite(scope.row)"
                            ></el-button>
                        </template>
                    </el-table-column>
                </el-table>
            </div>
        </div>

        <!-- User Directory Card -->
        <div class="panel-card" v-loading="loading">
            <div class="panel-card__header">
                <div class="panel-card__title">
                    <i class="el-icon-user-solid" aria-hidden="true"></i>
                    <span>{{ $t("views.admin.users.directory_title", { count: total }) }}</span>
                </div>
                <div class="filter-toolbar">
                    <el-input
                        v-model="filters.search"
                        size="small"
                        clearable
                        :placeholder="$t('views.admin.users.search_placeholder')"
                        prefix-icon="el-icon-search"
                        class="toolbar-search"
                        @keyup.enter.native="handleFilterChange"
                        @clear="handleFilterChange"
                    ></el-input>
                    <el-select v-model="filters.role" size="small" clearable :placeholder="$t('views.admin.users.all_roles')" class="toolbar-select" @change="handleFilterChange">
                        <el-option :label="$t('views.admin.common.roles.global_admin')" :value="1"></el-option>
                        <el-option :label="$t('views.admin.common.roles.standard_user')" :value="2"></el-option>
                        <el-option :label="$t('views.admin.common.roles.org_admin')" :value="3"></el-option>
                        <el-option :label="$t('views.admin.common.roles.org_user')" :value="4"></el-option>
                    </el-select>
                    <el-select v-model="filters.status" size="small" clearable :placeholder="$t('views.admin.users.all_statuses')" class="toolbar-select" @change="handleFilterChange">
                        <el-option :label="$t('globals.common.active')" value="active"></el-option>
                        <el-option :label="$t('views.admin.users.status_suspended')" value="suspended"></el-option>
                        <el-option :label="$t('views.admin.users.status_unverified')" value="unverified"></el-option>
                    </el-select>
                    <el-button size="small" icon="el-icon-refresh" @click="fetchUsers">{{ $t("globals.common.refresh") }}</el-button>
                    <el-button size="small" type="primary" icon="el-icon-plus" @click="openCreateUserModal">{{ $t("views.admin.users.create_user") }}</el-button>
                </div>
            </div>

            <div class="responsive-table-wrap">
                <el-table :data="users" size="small" stripe style="width: 100%">
                    <el-table-column :label="$t('views.admin.users.col_user')" min-width="200">
                        <template slot-scope="scope">
                            <div class="user-primary">
                                <strong>@{{ scope.row.username }}</strong>
                                <span class="uid-tag">#{{ scope.row.uid }}</span>
                                <span v-if="Number(scope.row.uid) === Number(currentUserId)" class="you-tag">{{ $t("views.admin.users.you_badge") }}</span>
                            </div>
                            <div class="sub-muted">{{ scope.row.first_name }} {{ scope.row.last_name }} &middot; {{ scope.row.email }}</div>
                        </template>
                    </el-table-column>

                    <el-table-column :label="$t('views.admin.users.col_role_security')" min-width="180">
                        <template slot="header">
                            <span class="th-with-help">
                                <span>{{ $t("views.admin.users.col_role_security") }}</span>
                                <help-tooltip
                                    :content="$t('views.admin.users.role_levels_tooltip')"
                                    :aria-label="$t('views.admin.users.col_role_security')"
                                    placement="top"
                                />
                            </span>
                        </template>
                        <template slot-scope="scope">
                            <div>
                                <span class="role-badge" :class="'is-' + roleMeta(scope.row.account_type).tone">
                                    <i :class="roleMeta(scope.row.account_type).icon" aria-hidden="true"></i>
                                    {{ roleMeta(scope.row.account_type).label }}
                                </span>
                            </div>
                            <div class="sub-muted" style="margin-top: 3px;">
                                <help-tooltip
                                    :content="scope.row.has_unique_recovery_key ? $t('views.admin.users.unique_recovery_key_tooltip') : $t('views.admin.users.shared_legacy_key_tooltip')"
                                    :wrap-focusable="true"
                                    placement="top"
                                >
                                    <span class="recovery-badge-hint" :class="scope.row.has_unique_recovery_key ? 'text-ok' : 'text-warn'">
                                        {{ scope.row.has_unique_recovery_key ? $t("views.admin.users.unique_recovery_key") : $t("views.admin.users.shared_legacy_key") }}
                                    </span>
                                </help-tooltip>
                            </div>
                        </template>
                    </el-table-column>

                    <el-table-column :label="$t('globals.common.status')" width="125">
                        <template slot-scope="scope">
                            <span v-if="scope.row.is_suspended" class="state-pill is-suspended">{{ $t("views.admin.users.status_suspended") }}</span>
                            <span v-else-if="scope.row.email_status === 1" class="state-pill is-active">{{ $t("globals.common.active") }}</span>
                            <span v-else class="state-pill is-unverified">{{ $t("views.admin.users.status_active_unverified") }}</span>
                        </template>
                    </el-table-column>

                    <el-table-column :label="$t('views.admin.users.col_sessions')" width="95" align="center">
                        <template slot-scope="scope">
                            <el-button type="text" size="mini" @click="openDossier(scope.row)">
                                <strong>{{ scope.row.sessions_count }}</strong> {{ $t("views.admin.users.sessions_active_suffix") }}
                            </el-button>
                        </template>
                    </el-table-column>

                    <el-table-column :label="$t('views.admin.users.col_workspace_simon')" min-width="165">
                        <template slot-scope="scope">
                            <div><strong>{{ formatBytes(scope.row.storage_bytes) }}</strong> {{ $tc("views.admin.users.files_paren", scope.row.files_count || 0, { count: scope.row.files_count || 0 }) }}</div>
                            <div class="sub-muted">{{ $tc("views.admin.users.tasks_count", scope.row.queues_count || 0, { count: scope.row.queues_count || 0 }) }} &middot; {{ $tc("views.admin.users.models_count", scope.row.models_count || 0, { count: scope.row.models_count || 0 }) }}</div>
                        </template>
                    </el-table-column>

                    <el-table-column :label="$t('views.admin.users.col_last_activity')" width="145">
                        <template slot-scope="scope">
                            <span class="sub-muted">{{ scope.row.last_activity_at || scope.row.created || "—" }}</span>
                        </template>
                    </el-table-column>

                    <el-table-column :label="$t('globals.common.actions')" min-width="255" align="right">
                        <template slot-scope="scope">
                            <div class="row-actions">
                                <el-button size="mini" plain @click="openDossier(scope.row)">{{ $t("views.admin.users.dossier_btn") }}</el-button>
                                <el-button size="mini" plain @click="openEditModal(scope.row)">{{ $t("globals.common.edit") }}</el-button>
                                <el-button size="mini" plain @click="openResetPwdModal(scope.row)">{{ $t("views.admin.users.password_btn") }}</el-button>
                                <help-tooltip
                                    :content="Number(scope.row.uid) === Number(currentUserId) ? $t('views.admin.users.cannot_delete_self') : $t('views.admin.users.delete_user_tooltip')"
                                    :wrap-focusable="true"
                                    placement="top"
                                >
                                    <el-button
                                        size="mini"
                                        type="danger"
                                        plain
                                        icon="el-icon-delete"
                                        :disabled="Number(scope.row.uid) === Number(currentUserId)"
                                        :aria-label="Number(scope.row.uid) === Number(currentUserId) ? $t('views.admin.users.cannot_delete_self') : $t('views.admin.users.delete_user_tooltip')"
                                        @click="confirmDeleteUser(scope.row)"
                                    ></el-button>
                                </help-tooltip>
                            </div>
                        </template>
                    </el-table-column>
                </el-table>
            </div>

            <div v-if="total > filters.limit" class="pagination-bar">
                <el-pagination
                    background
                    layout="prev, pager, next, total"
                    :current-page.sync="filters.page"
                    :page-size="filters.limit"
                    :total="total"
                    @current-change="fetchUsers"
                ></el-pagination>
            </div>
        </div>

        <!-- Create User Dialog -->
        <el-dialog :title="$t('views.admin.users.create_dialog_title')" :visible.sync="createDialog.visible" width="500px" append-to-body>
            <el-form :model="createDialog.form" label-position="top" size="small">
                <el-row :gutter="12">
                    <el-col :xs="24" :sm="12">
                        <el-form-item :label="$t('views.admin.users.field_username_req')">
                            <el-input v-model="createDialog.form.username" :placeholder="$t('views.admin.users.placeholder_username')"></el-input>
                        </el-form-item>
                    </el-col>
                    <el-col :xs="24" :sm="12">
                        <el-form-item>
                            <span slot="label" class="field-label-inline">
                                <span>{{ $t("views.admin.users.field_role_req") }}</span>
                                <help-tooltip
                                    :content="$t('views.admin.users.role_levels_tooltip')"
                                    :aria-label="$t('views.admin.users.field_role_req')"
                                    placement="top"
                                />
                            </span>
                            <el-select v-model="createDialog.form.account_type" style="width: 100%">
                                <el-option :label="$t('views.admin.common.roles.standard_user')" :value="2"></el-option>
                                <el-option :label="$t('views.admin.common.roles.global_administrator')" :value="1"></el-option>
                                <el-option :label="$t('views.admin.common.roles.organization_admin')" :value="3"></el-option>
                                <el-option :label="$t('views.admin.common.roles.organization_user')" :value="4"></el-option>
                            </el-select>
                        </el-form-item>
                    </el-col>
                </el-row>
                <el-row :gutter="12">
                    <el-col :xs="24" :sm="12">
                        <el-form-item :label="$t('views.admin.users.field_first_name_req')">
                            <el-input v-model="createDialog.form.first_name" :placeholder="$t('views.admin.users.placeholder_first_name')"></el-input>
                        </el-form-item>
                    </el-col>
                    <el-col :xs="24" :sm="12">
                        <el-form-item :label="$t('views.admin.users.field_last_name_req')">
                            <el-input v-model="createDialog.form.last_name" :placeholder="$t('views.admin.users.placeholder_last_name')"></el-input>
                        </el-form-item>
                    </el-col>
                </el-row>
                <el-form-item :label="$t('views.admin.users.field_email_req')">
                    <el-input v-model="createDialog.form.email" :placeholder="$t('views.admin.users.placeholder_email')"></el-input>
                </el-form-item>
                <el-form-item :label="$t('views.admin.users.field_initial_password_req')">
                    <el-input v-model="createDialog.form.password" type="password" show-password :placeholder="$t('views.admin.users.placeholder_initial_password')"></el-input>
                </el-form-item>
            </el-form>
            <div v-if="createDialog.createdRecoveryKey" class="secret-callout">
                <div class="secret-callout__title">{{ $t("views.admin.users.created_recovery_title") }}</div>
                <div class="secret-callout__row">
                    <code>{{ createDialog.createdRecoveryKey }}</code>
                    <el-button size="mini" plain @click="copyCode(createDialog.createdRecoveryKey)">{{ $t("globals.buttons.copy") }}</el-button>
                </div>
            </div>
            <span slot="footer">
                <el-button size="small" @click="createDialog.visible = false">{{ $t("globals.buttons.close") }}</el-button>
                <el-button v-if="!createDialog.createdRecoveryKey" size="small" type="primary" :loading="createDialog.saving" @click="submitCreateUser">
                    {{ $t("views.admin.users.create_account_btn") }}
                </el-button>
            </span>
        </el-dialog>

        <!-- Edit User / Role / Status Dialog -->
        <el-dialog :title="$t('views.admin.users.edit_dialog_title')" :visible.sync="editDialog.visible" width="500px" append-to-body>
            <el-form :model="editDialog.form" label-position="top" size="small">
                <el-row :gutter="12">
                    <el-col :xs="24" :sm="12">
                        <el-form-item :label="$t('views.admin.users.field_first_name')">
                            <el-input v-model="editDialog.form.first_name"></el-input>
                        </el-form-item>
                    </el-col>
                    <el-col :xs="24" :sm="12">
                        <el-form-item :label="$t('views.admin.users.field_last_name')">
                            <el-input v-model="editDialog.form.last_name"></el-input>
                        </el-form-item>
                    </el-col>
                </el-row>
                <el-form-item :label="$t('views.admin.users.field_email')">
                    <el-input v-model="editDialog.form.email"></el-input>
                </el-form-item>
                <el-row :gutter="12">
                    <el-col :xs="24" :sm="12">
                        <el-form-item>
                            <span slot="label" class="field-label-inline">
                                <span>{{ $t("views.admin.users.field_platform_role") }}</span>
                                <help-tooltip
                                    :content="$t('views.admin.users.role_levels_tooltip')"
                                    :aria-label="$t('views.admin.users.field_platform_role')"
                                    placement="top"
                                />
                            </span>
                            <el-select v-model="editDialog.form.account_type" style="width: 100%" :disabled="Number(editDialog.form.uid) === Number(currentUserId)">
                                <el-option :label="$t('views.admin.common.roles.global_administrator')" :value="1"></el-option>
                                <el-option :label="$t('views.admin.common.roles.standard_user')" :value="2"></el-option>
                                <el-option :label="$t('views.admin.common.roles.organization_admin')" :value="3"></el-option>
                                <el-option :label="$t('views.admin.common.roles.organization_user')" :value="4"></el-option>
                            </el-select>
                        </el-form-item>
                    </el-col>
                    <el-col :xs="24" :sm="12">
                        <el-form-item :label="$t('views.admin.users.field_account_status')">
                            <el-select v-model="editDialog.form.email_status" style="width: 100%" :disabled="Number(editDialog.form.uid) === Number(currentUserId)">
                                <el-option :label="$t('views.admin.users.status_active_verified')" :value="1"></el-option>
                                <el-option :label="$t('views.admin.users.status_active_unverified')" :value="0"></el-option>
                                <el-option :label="$t('views.admin.users.status_suspended_detail')" :value="-1"></el-option>
                            </el-select>
                        </el-form-item>
                    </el-col>
                </el-row>
                <el-checkbox v-model="editDialog.form.rotate_recovery_key">
                    {{ $t("views.admin.users.rotate_recovery_checkbox") }}
                </el-checkbox>
            </el-form>
            <div v-if="editDialog.rotatedKey" class="secret-callout">
                <div class="secret-callout__title">{{ $t("views.admin.users.rotated_recovery_title") }}</div>
                <div class="secret-callout__row">
                    <code>{{ editDialog.rotatedKey }}</code>
                    <el-button size="mini" plain @click="copyCode(editDialog.rotatedKey)">{{ $t("globals.buttons.copy") }}</el-button>
                </div>
            </div>
            <span slot="footer">
                <el-button size="small" @click="editDialog.visible = false">{{ $t("globals.buttons.close") }}</el-button>
                <el-button size="small" type="primary" :loading="editDialog.saving" @click="submitEditUser">{{ $t("views.admin.users.save_changes_btn") }}</el-button>
            </span>
        </el-dialog>

        <!-- Password Reset Dialog -->
        <el-dialog :title="$t('views.admin.users.pwd_dialog_title', { username: pwdDialog.username })" :visible.sync="pwdDialog.visible" width="460px" append-to-body>
            <el-form label-position="top" size="small">
                <el-form-item :label="$t('views.admin.users.field_new_password')">
                    <el-input v-model="pwdDialog.password" type="password" show-password :placeholder="$t('views.admin.users.placeholder_new_password')"></el-input>
                </el-form-item>
                <el-checkbox v-model="pwdDialog.revoke_sessions">
                    {{ $t("views.admin.users.revoke_sessions_checkbox") }}
                </el-checkbox>
            </el-form>
            <div v-if="pwdDialog.tempPassword" class="secret-callout">
                <div class="secret-callout__title">{{ $t("views.admin.users.temp_password_title") }}</div>
                <div class="secret-callout__row">
                    <code>{{ pwdDialog.tempPassword }}</code>
                    <el-button size="mini" plain @click="copyCode(pwdDialog.tempPassword)">{{ $t("globals.buttons.copy") }}</el-button>
                </div>
            </div>
            <span slot="footer">
                <el-button size="small" @click="pwdDialog.visible = false">{{ $t("globals.buttons.close") }}</el-button>
                <el-button size="small" type="primary" :loading="pwdDialog.saving" @click="submitPasswordReset">{{ $t("views.admin.users.reset_password_btn") }}</el-button>
            </span>
        </el-dialog>

        <!-- Create Invite Code Dialog -->
        <el-dialog :title="$t('views.admin.users.invite_dialog_title')" :visible.sync="inviteDialog.visible" width="460px" append-to-body>
            <el-form :model="inviteDialog.form" label-position="top" size="small">
                <el-form-item :label="$t('views.admin.users.field_invite_label')">
                    <el-input v-model="inviteDialog.form.label" :placeholder="$t('views.admin.users.placeholder_invite_label')"></el-input>
                </el-form-item>
                <el-form-item :label="$t('views.admin.users.field_custom_code')">
                    <el-input v-model="inviteDialog.form.code" :placeholder="$t('views.admin.users.placeholder_custom_code')"></el-input>
                </el-form-item>
                <el-row :gutter="12">
                    <el-col :xs="24" :sm="12">
                        <el-form-item>
                            <span slot="label" class="field-label-inline">
                                <span>{{ $t("views.admin.users.field_role_granted") }}</span>
                                <help-tooltip
                                    :content="$t('views.admin.users.role_levels_tooltip')"
                                    :aria-label="$t('views.admin.users.field_role_granted')"
                                    placement="top"
                                />
                            </span>
                            <el-select v-model="inviteDialog.form.assign_account_type" style="width: 100%">
                                <el-option :label="$t('views.admin.common.roles.standard_user')" :value="2"></el-option>
                                <el-option :label="$t('views.admin.common.roles.global_administrator')" :value="1"></el-option>
                                <el-option :label="$t('views.admin.common.roles.organization_admin')" :value="3"></el-option>
                                <el-option :label="$t('views.admin.common.roles.organization_user')" :value="4"></el-option>
                            </el-select>
                        </el-form-item>
                    </el-col>
                    <el-col :xs="24" :sm="12">
                        <el-form-item>
                            <span slot="label" class="field-label-inline">
                                <span>{{ $t("views.admin.users.field_max_uses") }}</span>
                                <help-tooltip
                                    :content="$t('views.admin.users.max_uses_tooltip')"
                                    :aria-label="$t('views.admin.users.field_max_uses')"
                                    placement="top"
                                />
                            </span>
                            <el-input-number v-model="inviteDialog.form.max_uses" :min="0" :max="10000" style="width: 100%"></el-input-number>
                        </el-form-item>
                    </el-col>
                </el-row>
                <el-form-item :label="$t('views.admin.users.field_expiration')">
                    <el-select v-model="inviteDialog.form.expires_in_days" style="width: 100%">
                        <el-option :label="$t('views.admin.users.expire_days', { count: 7 })" :value="7"></el-option>
                        <el-option :label="$t('views.admin.users.expire_days', { count: 30 })" :value="30"></el-option>
                        <el-option :label="$t('views.admin.users.expire_days', { count: 90 })" :value="90"></el-option>
                        <el-option :label="$t('views.admin.users.never_expires')" :value="0"></el-option>
                    </el-select>
                </el-form-item>
            </el-form>
            <span slot="footer">
                <el-button size="small" @click="inviteDialog.visible = false">{{ $t("globals.buttons.cancel") }}</el-button>
                <el-button size="small" type="primary" :loading="inviteDialog.saving" @click="submitCreateInvite">{{ $t("views.admin.users.generate_invite_btn") }}</el-button>
            </span>
        </el-dialog>

        <!-- User Dossier & Active Sessions Drawer -->
        <el-dialog
            :title="dossier.user ? $t('views.admin.users.dossier_title_user', { username: dossier.user.username, uid: dossier.user.uid }) : $t('views.admin.users.dossier_title_default')"
            :visible.sync="dossier.visible"
            width="760px"
            top="5vh"
            append-to-body
        >
            <div v-loading="dossier.loading">
                <div v-if="dossier.user" class="dossier-body">
                    <div class="dossier-summary-strip">
                        <div><strong>{{ $t("views.admin.users.dossier_name") }}</strong> {{ dossier.user.first_name }} {{ dossier.user.last_name }}</div>
                        <div><strong>{{ $t("views.admin.users.dossier_email") }}</strong> {{ dossier.user.email }}</div>
                        <div><strong>{{ $t("views.admin.users.dossier_role") }}</strong> {{ dossier.user.role_label }}</div>
                        <div><strong>{{ $t("views.admin.users.dossier_recovery_key") }}</strong> <code>{{ dossier.user.recovery_key_hint }}</code></div>
                    </div>

                    <div class="dossier-section-header">
                        <span>{{ $t("views.admin.users.active_sessions_heading", { count: dossier.sessions.length }) }}</span>
                        <el-button
                            v-if="dossier.sessions.length > 0"
                            size="mini"
                            type="warning"
                            plain
                            @click="revokeAllUserSessions(dossier.user.uid)"
                        >
                            {{ $t("views.admin.users.revoke_non_current") }}
                        </el-button>
                    </div>
                    <el-table :data="dossier.sessions" size="mini" border style="width: 100%; margin-bottom: 14px;">
                        <el-table-column prop="id" :label="$t('views.admin.users.col_session_id')" width="90"></el-table-column>
                        <el-table-column prop="token_preview" :label="$t('views.admin.users.col_token_prefix')" width="145"></el-table-column>
                        <el-table-column prop="remote_ip" :label="$t('views.admin.users.col_remote_ip')" width="135"></el-table-column>
                        <el-table-column prop="created" :label="$t('globals.common.created')" min-width="145"></el-table-column>
                        <el-table-column :label="$t('views.admin.users.col_action')" width="125" align="right">
                            <template slot-scope="scope">
                                <el-tag v-if="scope.row.is_current_session" size="mini" type="success">{{ $t("views.admin.users.current_session_tag") }}</el-tag>
                                <el-button v-else size="mini" type="danger" plain @click="revokeSingleSession(scope.row.id)">{{ $t("views.admin.users.revoke_btn") }}</el-button>
                            </template>
                        </el-table-column>
                    </el-table>

                    <div class="dossier-section-header">
                        <span>{{ $t("views.admin.users.recent_activity_heading", { count: dossier.recent_activity.length }) }}</span>
                    </div>
                    <div v-if="dossier.recent_activity.length === 0" class="empty-state-mini">{{ $t("views.admin.users.no_recent_activity") }}</div>
                    <div v-else class="dossier-log-box">
                        <div v-for="(ev, idx) in dossier.recent_activity" :key="ev.id || idx" class="dossier-log-line">
                            <span class="log-ts">{{ ev.ts }}</span>
                            <span class="log-lvl" :class="'is-' + String(ev.level || 'INFO').toLowerCase()">{{ ev.level }}</span>
                            <span class="log-msg">{{ ev.message }}</span>
                        </div>
                    </div>
                </div>
            </div>
        </el-dialog>
    </div>
</template>

<script>
import {
    adminFetchUsers,
    adminFetchUserDossier,
    adminCreateUser,
    adminUpdateUser,
    adminResetUserPassword,
    adminDeleteUser,
    adminRevokeSessions,
    adminFetchInvites,
    adminCreateInvite,
    adminUpdateInviteOrSettings,
} from "@/api/backend";
import { formatBytes, roleMeta, copyTextToClipboard } from "../adminUtils";

export default {
    name: "AdminUsersTab",
    data: function () {
        return {
            loading: false,
            invitesLoading: false,
            showInvitesPanel: false,
            users: [],
            total: 0,
            filters: {
                search: "",
                role: "",
                status: "",
                page: 1,
                limit: 25,
            },
            regSettings: {
                open_registration_enabled: true,
                allow_atomiclab_bypass: true,
            },
            invites: [],
            createDialog: {
                visible: false,
                saving: false,
                createdRecoveryKey: "",
                form: {
                    username: "",
                    email: "",
                    first_name: "",
                    last_name: "",
                    password: "",
                    account_type: 2,
                },
            },
            editDialog: {
                visible: false,
                saving: false,
                rotatedKey: "",
                form: {
                    uid: 0,
                    first_name: "",
                    last_name: "",
                    email: "",
                    account_type: 2,
                    email_status: 1,
                    rotate_recovery_key: false,
                },
            },
            pwdDialog: {
                visible: false,
                saving: false,
                uid: 0,
                username: "",
                password: "",
                revoke_sessions: true,
                tempPassword: "",
            },
            inviteDialog: {
                visible: false,
                saving: false,
                form: {
                    label: "",
                    code: "",
                    assign_account_type: 2,
                    max_uses: 1,
                    expires_in_days: 30,
                },
            },
            dossier: {
                visible: false,
                loading: false,
                user: null,
                sessions: [],
                recent_activity: [],
            },
        };
    },
    computed: {
        currentUserId: function () {
            return this.$store && this.$store.getters ? this.$store.getters.user_id : 0;
        },
    },
    mounted: function () {
        this.refreshAll();
    },
    methods: {
        formatBytes: formatBytes,
        roleMeta: roleMeta,
        refreshAll: function () {
            this.fetchUsers();
            this.fetchInvitesAndPolicy();
        },
        handleFilterChange: function () {
            this.filters.page = 1;
            this.fetchUsers();
        },
        fetchUsers: function () {
            this.loading = true;
            adminFetchUsers(this.filters)
                .then((res) => {
                    this.loading = false;
                    var d = res && res.data && res.data.data ? res.data.data : null;
                    if (d) {
                        this.users = Array.isArray(d.items) ? d.items : [];
                        this.total = Number(d.total) || 0;
                    }
                })
                .catch(() => {
                    this.loading = false;
                });
        },
        fetchInvitesAndPolicy: function () {
            this.invitesLoading = true;
            adminFetchInvites()
                .then((res) => {
                    this.invitesLoading = false;
                    var d = res && res.data && res.data.data ? res.data.data : null;
                    if (d) {
                        if (d.settings) {
                            this.regSettings.open_registration_enabled = Boolean(d.settings.open_registration_enabled);
                            this.regSettings.allow_atomiclab_bypass = Boolean(d.settings.allow_atomiclab_bypass);
                        }
                        this.invites = Array.isArray(d.invites) ? d.invites : [];
                    }
                })
                .catch(() => {
                    this.invitesLoading = false;
                });
        },
        saveRegistrationSettings: function () {
            var self = this;
            adminUpdateInviteOrSettings({
                action: "update_settings",
                open_registration_enabled: self.regSettings.open_registration_enabled,
                allow_atomiclab_bypass: self.regSettings.allow_atomiclab_bypass,
            })
                .then(function () {
                    self.$message.success(self.$t("views.admin.users.toasts.policy_updated"));
                    self.$emit("mutated");
                })
                .catch(function () {
                    self.fetchInvitesAndPolicy();
                });
        },
        openCreateInviteModal: function () {
            this.inviteDialog.form = {
                label: "",
                code: "",
                assign_account_type: 2,
                max_uses: 1,
                expires_in_days: 30,
            };
            this.inviteDialog.visible = true;
        },
        submitCreateInvite: function () {
            var self = this;
            self.inviteDialog.saving = true;
            adminCreateInvite(self.inviteDialog.form)
                .then(function (res) {
                    self.inviteDialog.saving = false;
                    var created = res && res.data && res.data.data ? res.data.data : null;
                    if (created && created.code) {
                        self.inviteDialog.visible = false;
                        self.showInvitesPanel = true;
                        self.fetchInvitesAndPolicy();
                        self.copyCode(created.code);
                        self.$emit("mutated");
                    }
                })
                .catch(function (err) {
                    self.inviteDialog.saving = false;
                    self.notifyError(err, self.$t("views.admin.users.toasts.create_invite_failed"));
                });
        },
        toggleInvite: function (inv) {
            var self = this;
            adminUpdateInviteOrSettings({
                action: "toggle_invite",
                invite_id: inv.id,
                is_active: !inv.is_active,
            }).then(function () {
                self.fetchInvitesAndPolicy();
                self.$emit("mutated");
            });
        },
        deleteInvite: function (inv) {
            var self = this;
            self.$confirm(
                self.$t("views.admin.users.toasts.delete_invite_confirm", { code: inv.code }),
                self.$t("views.admin.users.toasts.delete_invite_title"),
                {
                    confirmButtonText: self.$t("globals.buttons.ok"),
                    cancelButtonText: self.$t("globals.buttons.cancel"),
                    type: "warning",
                }
            )
                .then(function () {
                    adminUpdateInviteOrSettings({ action: "delete_invite", invite_id: inv.id }).then(function () {
                        self.fetchInvitesAndPolicy();
                        self.$emit("mutated");
                    });
                })
                .catch(function () {});
        },
        openCreateUserModal: function () {
            this.createDialog.createdRecoveryKey = "";
            this.createDialog.form = {
                username: "",
                email: "",
                first_name: "",
                last_name: "",
                password: "",
                account_type: 2,
            };
            this.createDialog.visible = true;
        },
        submitCreateUser: function () {
            var self = this;
            self.createDialog.saving = true;
            adminCreateUser(self.createDialog.form)
                .then(function (res) {
                    self.createDialog.saving = false;
                    var d = res && res.data && res.data.data ? res.data.data : null;
                    if (d) {
                        self.createDialog.createdRecoveryKey = d.recovery_key || "";
                        self.$message.success(self.$t("views.admin.users.toasts.user_created", { username: d.username }));
                        self.fetchUsers();
                        self.$emit("mutated");
                    }
                })
                .catch(function (err) {
                    self.createDialog.saving = false;
                    self.notifyError(err, self.$t("views.admin.users.toasts.create_user_failed"));
                });
        },
        openEditModal: function (row) {
            this.editDialog.rotatedKey = "";
            this.editDialog.form = {
                uid: row.uid,
                first_name: row.first_name || "",
                last_name: row.last_name || "",
                email: row.email || "",
                account_type: row.account_type,
                email_status: row.email_status,
                rotate_recovery_key: false,
            };
            this.editDialog.visible = true;
        },
        submitEditUser: function () {
            var self = this;
            self.editDialog.saving = true;
            adminUpdateUser(self.editDialog.form)
                .then(function (res) {
                    self.editDialog.saving = false;
                    var d = res && res.data && res.data.data ? res.data.data : null;
                    if (d && d.rotated_recovery_key) {
                        self.editDialog.rotatedKey = d.rotated_recovery_key;
                        self.editDialog.form.rotate_recovery_key = false;
                    } else {
                        self.editDialog.visible = false;
                    }
                    self.$message.success(self.$t("views.admin.users.toasts.user_updated"));
                    self.fetchUsers();
                    self.$emit("mutated");
                })
                .catch(function (err) {
                    self.editDialog.saving = false;
                    self.notifyError(err, self.$t("views.admin.users.toasts.update_user_failed"));
                });
        },
        openResetPwdModal: function (row) {
            this.pwdDialog.uid = row.uid;
            this.pwdDialog.username = row.username;
            this.pwdDialog.password = "";
            this.pwdDialog.revoke_sessions = true;
            this.pwdDialog.tempPassword = "";
            this.pwdDialog.visible = true;
        },
        submitPasswordReset: function () {
            var self = this;
            self.pwdDialog.saving = true;
            adminResetUserPassword({
                uid: self.pwdDialog.uid,
                password: self.pwdDialog.password,
                revoke_sessions: self.pwdDialog.revoke_sessions,
            })
                .then(function (res) {
                    self.pwdDialog.saving = false;
                    var d = res && res.data && res.data.data ? res.data.data : null;
                    if (d && d.temporary_password) {
                        self.pwdDialog.tempPassword = d.temporary_password;
                        self.$message.success(self.$t("views.admin.users.toasts.temp_password_generated"));
                    } else {
                        self.pwdDialog.visible = false;
                        self.$message.success(self.$t("views.admin.users.toasts.password_updated"));
                    }
                    self.fetchUsers();
                    self.$emit("mutated");
                })
                .catch(function (err) {
                    self.pwdDialog.saving = false;
                    self.notifyError(err, self.$t("views.admin.users.toasts.password_reset_failed"));
                });
        },
        confirmDeleteUser: function (row) {
            var self = this;
            self.$confirm(
                self.$t("views.admin.users.toasts.delete_user_confirm", {
                    username: row.username,
                    uid: row.uid,
                    queues: row.queues_count,
                    files: row.files_count,
                }),
                self.$t("views.admin.users.toasts.delete_user_title"),
                {
                    confirmButtonText: self.$t("views.admin.users.toasts.delete_permanently"),
                    cancelButtonText: self.$t("globals.buttons.cancel"),
                    type: "error",
                }
            )
                .then(function () {
                    adminDeleteUser({ uid: row.uid })
                        .then(function () {
                            self.$message.success(self.$t("views.admin.users.toasts.user_deleted", { username: row.username }));
                            self.fetchUsers();
                            self.$emit("mutated");
                        })
                        .catch(function (err) {
                            self.notifyError(err, self.$t("views.admin.users.toasts.delete_user_failed"));
                        });
                })
                .catch(function () {});
        },
        openDossier: function (row) {
            this.dossier.visible = true;
            this.dossier.loading = true;
            this.dossier.user = row;
            this.dossier.sessions = [];
            this.dossier.recent_activity = [];
            adminFetchUserDossier(row.uid)
                .then((res) => {
                    this.dossier.loading = false;
                    var d = res && res.data && res.data.data ? res.data.data : null;
                    if (d) {
                        this.dossier.user = d.user || row;
                        this.dossier.sessions = Array.isArray(d.sessions) ? d.sessions : [];
                        this.dossier.recent_activity = Array.isArray(d.recent_activity) ? d.recent_activity : [];
                    }
                })
                .catch(() => {
                    this.dossier.loading = false;
                });
        },
        revokeSingleSession: function (sessionRowId) {
            var self = this;
            adminRevokeSessions({ session_id: sessionRowId })
                .then(function () {
                    self.$message.success(self.$t("views.admin.users.toasts.session_revoked"));
                    if (self.dossier.user) {
                        self.openDossier(self.dossier.user);
                    }
                    self.fetchUsers();
                    self.$emit("mutated");
                })
                .catch(function (err) {
                    self.notifyError(err, self.$t("views.admin.users.toasts.revoke_session_failed"));
                });
        },
        revokeAllUserSessions: function (uid) {
            var self = this;
            adminRevokeSessions({ uid: uid })
                .then(function (res) {
                    var cnt = res && res.data && res.data.data ? res.data.data.revoked_count : 0;
                    self.$message.success(self.$tc("views.admin.users.toasts.sessions_revoked", cnt || 0, { count: cnt || 0 }));
                    if (self.dossier.user) {
                        self.openDossier(self.dossier.user);
                    }
                    self.fetchUsers();
                    self.$emit("mutated");
                })
                .catch(function (err) {
                    self.notifyError(err, self.$t("views.admin.users.toasts.revoke_sessions_failed"));
                });
        },
        copyCode: function (txt) {
            var self = this;
            copyTextToClipboard(txt).then(function (ok) {
                if (ok) {
                    self.$message.success(self.$t("globals.common.copied"));
                }
            });
        },
        notifyError: function (err, fallback) {
            var msg =
                (err && err.response && err.response.data && err.response.data.message) ||
                (err && err.message) ||
                fallback;
            this.$message.error(msg);
        },
    },
};
</script>

<style rel="stylesheet/scss" lang="scss" scoped>
.panel-card {
    background: #ffffff;
    border: 1px solid #e2e8f0;
    border-radius: 12px;
    padding: 14px 16px;
    margin-bottom: 14px;

    &__header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
        flex-wrap: wrap;
        margin-bottom: 12px;
    }

    &__title {
        display: inline-flex;
        align-items: center;
        gap: 8px;
        font-size: 14px;
        font-weight: 700;
        color: #0f172a;
    }
}

.header-actions,
.filter-toolbar {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 8px;
}

.toolbar-search {
    width: 240px;
}

.toolbar-select {
    width: 140px;
}

.policy-toggles {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 12px;
}

.policy-toggle-item {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    padding: 10px 12px;
    border-radius: 9px;
    background: #f8fafc;
    border: 1px solid #e2e8f0;

    &__text {
        display: flex;
        flex-direction: column;
        gap: 2px;
        font-size: 12px;
        color: #475569;

        strong {
            font-size: 12.5px;
            color: #0f172a;
        }
    }
}

.responsive-table-wrap,
.invites-table-wrap {
    width: 100%;
    overflow-x: auto;
}

.user-primary {
    display: flex;
    align-items: center;
    gap: 6px;
    color: #0f172a;
}

.uid-tag {
    font-size: 11px;
    color: #64748b;
    font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
}

.you-tag {
    padding: 1px 6px;
    border-radius: 999px;
    background: #dbeafe;
    color: #1d4ed8;
    font-size: 10.5px;
    font-weight: 700;
}

.sub-muted {
    font-size: 11.5px;
    color: #64748b;
}

.text-ok {
    color: #059669;
    font-weight: 600;
}

.text-warn {
    color: #d97706;
    font-weight: 600;
}

.th-with-help,
.field-label-inline {
    display: inline-flex;
    align-items: center;
    gap: 2px;
}

.recovery-badge-hint {
    border-bottom: 1px dotted currentColor;
    cursor: help;
}

.role-badge {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    padding: 2px 8px;
    border-radius: 999px;
    font-size: 11px;
    font-weight: 700;

    &.is-admin {
        background: #eef2ff;
        color: #4338ca;
    }
    &.is-org-admin {
        background: #e0f2fe;
        color: #0369a1;
    }
    &.is-org-user,
    &.is-user {
        background: #f1f5f9;
        color: #475569;
    }
}

.state-pill {
    display: inline-block;
    padding: 2px 8px;
    border-radius: 999px;
    font-size: 11px;
    font-weight: 700;

    &.is-active {
        background: #dcfce7;
        color: #15803d;
    }
    &.is-unverified {
        background: #f1f5f9;
        color: #475569;
    }
    &.is-suspended {
        background: #ffe4e6;
        color: #be123c;
    }
}

.row-actions {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    flex-wrap: wrap;
    justify-content: flex-end;

    .el-button + .el-button {
        margin-left: 0;
    }
}

.code-cell {
    display: inline-flex;
    align-items: center;
    gap: 6px;
}

.secret-callout {
    margin-top: 12px;
    padding: 10px 12px;
    border-radius: 8px;
    background: #eff6ff;
    border: 1px solid #bfdbfe;

    &__title {
        font-size: 12px;
        font-weight: 700;
        color: #1e3a8a;
        margin-bottom: 6px;
    }

    &__row {
        display: flex;
        align-items: center;
        gap: 8px;

        code {
            flex: 1 1 auto;
            padding: 6px 8px;
            border-radius: 6px;
            background: #0f172a;
            color: #38bdf8;
            font-size: 12.5px;
            word-break: break-all;
        }
    }
}

.dossier-summary-strip {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 8px;
    padding: 10px 12px;
    border-radius: 8px;
    background: #f8fafc;
    border: 1px solid #e2e8f0;
    font-size: 12.5px;
    margin-bottom: 14px;
}

.dossier-section-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    font-size: 13px;
    font-weight: 700;
    color: #0f172a;
    margin-bottom: 8px;
}

.dossier-log-box {
    max-height: 240px;
    overflow-y: auto;
    background: #0f172a;
    color: #e2e8f0;
    border-radius: 8px;
    padding: 8px 10px;
    font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
    font-size: 11.5px;
}

.dossier-log-line {
    display: flex;
    gap: 8px;
    padding: 3px 0;
    border-bottom: 1px solid rgba(148, 163, 184, 0.12);

    .log-ts {
        color: #94a3b8;
        white-space: nowrap;
    }
    .log-lvl {
        font-weight: 700;
        min-width: 54px;
        &.is-success {
            color: #4ade80;
        }
        &.is-warn {
            color: #fbbf24;
        }
        &.is-error {
            color: #f87171;
        }
        &.is-info {
            color: #38bdf8;
        }
    }
    .log-msg {
        color: #f1f5f9;
        word-break: break-word;
    }
}

.pagination-bar {
    margin-top: 12px;
    display: flex;
    justify-content: flex-end;
}

@media (max-width: 767px) {
    .policy-toggles,
    .dossier-summary-strip {
        grid-template-columns: 1fr;
    }
    .toolbar-search,
    .toolbar-select {
        width: 100%;
    }
}
</style>
