<template>
    <div class="admin-users-tab">
        <!-- Registration Governance & Invite Codes Strip -->
        <div class="panel-card policy-card" v-loading="invitesLoading">
            <div class="panel-card__header">
                <div class="panel-card__title">
                    <i class="el-icon-key" aria-hidden="true"></i>
                    <span>Registration Policy &amp; Invite Codes</span>
                </div>
                <div class="header-actions">
                    <el-button size="mini" plain @click="showInvitesPanel = !showInvitesPanel">
                        {{ showInvitesPanel ? "Hide Invite Codes" : "Manage Invite Codes (" + invites.length + ")" }}
                    </el-button>
                    <el-button size="mini" type="primary" icon="el-icon-plus" @click="openCreateInviteModal">
                        New Invite Code
                    </el-button>
                </div>
            </div>

            <div class="policy-toggles">
                <div class="policy-toggle-item">
                    <div class="policy-toggle-item__text">
                        <strong>Open Public Registration</strong>
                        <span>Allow new users with a valid registration code to sign up. When off, only Administrator Invite Codes can register.</span>
                    </div>
                    <el-switch v-model="regSettings.open_registration_enabled" @change="saveRegistrationSettings"></el-switch>
                </div>
                <div class="policy-toggle-item">
                    <div class="policy-toggle-item__text">
                        <strong>Allow Shared "atomiclab" Standard-User Bypass</strong>
                        <span>Accepts <code>atomiclab</code> for standard-user registration (never grants admin and cannot reset passwords).</span>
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
                    <el-table-column label="Invite Code" min-width="165">
                        <template slot-scope="scope">
                            <div class="code-cell">
                                <code>{{ scope.row.code }}</code>
                                <el-button type="text" size="mini" icon="el-icon-document-copy" title="Copy code" @click="copyCode(scope.row.code)"></el-button>
                            </div>
                            <div v-if="scope.row.label" class="sub-muted">{{ scope.row.label }}</div>
                        </template>
                    </el-table-column>
                    <el-table-column label="Assigned Role" width="145">
                        <template slot-scope="scope">
                            <span class="role-badge" :class="'is-' + roleMeta(scope.row.assign_account_type).tone">
                                {{ roleMeta(scope.row.assign_account_type).label }}
                            </span>
                        </template>
                    </el-table-column>
                    <el-table-column label="Usage" width="110">
                        <template slot-scope="scope">
                            {{ scope.row.uses_count }} / {{ scope.row.max_uses === 0 ? "∞" : scope.row.max_uses }}
                        </template>
                    </el-table-column>
                    <el-table-column label="Expires" width="145">
                        <template slot-scope="scope">
                            <span>{{ scope.row.expires_at || "Never" }}</span>
                        </template>
                    </el-table-column>
                    <el-table-column label="Status" width="110">
                        <template slot-scope="scope">
                            <el-tag size="mini" :type="scope.row.is_active && !scope.row.is_expired ? 'success' : 'info'">
                                {{ scope.row.is_expired ? "Expired" : scope.row.is_active ? "Active" : "Disabled" }}
                            </el-tag>
                        </template>
                    </el-table-column>
                    <el-table-column label="Actions" width="150" align="right">
                        <template slot-scope="scope">
                            <el-button size="mini" plain @click="toggleInvite(scope.row)">
                                {{ scope.row.is_active ? "Disable" : "Enable" }}
                            </el-button>
                            <el-button size="mini" type="danger" plain icon="el-icon-delete" @click="deleteInvite(scope.row)"></el-button>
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
                    <span>Platform Users ({{ total }})</span>
                </div>
                <div class="filter-toolbar">
                    <el-input
                        v-model="filters.search"
                        size="small"
                        clearable
                        placeholder="Search username, name, or email..."
                        prefix-icon="el-icon-search"
                        class="toolbar-search"
                        @keyup.enter.native="handleFilterChange"
                        @clear="handleFilterChange"
                    ></el-input>
                    <el-select v-model="filters.role" size="small" clearable placeholder="All roles" class="toolbar-select" @change="handleFilterChange">
                        <el-option label="Global Admin" :value="1"></el-option>
                        <el-option label="Standard User" :value="2"></el-option>
                        <el-option label="Org Admin" :value="3"></el-option>
                        <el-option label="Org User" :value="4"></el-option>
                    </el-select>
                    <el-select v-model="filters.status" size="small" clearable placeholder="All statuses" class="toolbar-select" @change="handleFilterChange">
                        <el-option label="Active" value="active"></el-option>
                        <el-option label="Suspended" value="suspended"></el-option>
                        <el-option label="Unverified" value="unverified"></el-option>
                    </el-select>
                    <el-button size="small" icon="el-icon-refresh" @click="fetchUsers">Refresh</el-button>
                    <el-button size="small" type="primary" icon="el-icon-plus" @click="openCreateUserModal">Create User</el-button>
                </div>
            </div>

            <div class="responsive-table-wrap">
                <el-table :data="users" size="small" stripe style="width: 100%">
                    <el-table-column label="User" min-width="200">
                        <template slot-scope="scope">
                            <div class="user-primary">
                                <strong>@{{ scope.row.username }}</strong>
                                <span class="uid-tag">#{{ scope.row.uid }}</span>
                                <span v-if="Number(scope.row.uid) === Number(currentUserId)" class="you-tag">You</span>
                            </div>
                            <div class="sub-muted">{{ scope.row.first_name }} {{ scope.row.last_name }} &middot; {{ scope.row.email }}</div>
                        </template>
                    </el-table-column>

                    <el-table-column label="Role &amp; Security" min-width="165">
                        <template slot-scope="scope">
                            <div>
                                <span class="role-badge" :class="'is-' + roleMeta(scope.row.account_type).tone">
                                    <i :class="roleMeta(scope.row.account_type).icon" aria-hidden="true"></i>
                                    {{ roleMeta(scope.row.account_type).label }}
                                </span>
                            </div>
                            <div class="sub-muted" style="margin-top: 3px;">
                                <span :class="scope.row.has_unique_recovery_key ? 'text-ok' : 'text-warn'">
                                    {{ scope.row.has_unique_recovery_key ? "Unique recovery key" : "Shared/legacy key" }}
                                </span>
                            </div>
                        </template>
                    </el-table-column>

                    <el-table-column label="Status" width="115">
                        <template slot-scope="scope">
                            <span v-if="scope.row.is_suspended" class="state-pill is-suspended">Suspended</span>
                            <span v-else-if="scope.row.email_status === 1" class="state-pill is-active">Active</span>
                            <span v-else class="state-pill is-unverified">Active (Unverified)</span>
                        </template>
                    </el-table-column>

                    <el-table-column label="Sessions" width="90" align="center">
                        <template slot-scope="scope">
                            <el-button type="text" size="mini" @click="openDossier(scope.row)">
                                <strong>{{ scope.row.sessions_count }}</strong> active
                            </el-button>
                        </template>
                    </el-table-column>

                    <el-table-column label="Workspace &amp; SIMON" min-width="165">
                        <template slot-scope="scope">
                            <div><strong>{{ formatBytes(scope.row.storage_bytes) }}</strong> ({{ scope.row.files_count }} files)</div>
                            <div class="sub-muted">{{ scope.row.queues_count }} tasks &middot; {{ scope.row.models_count }} models</div>
                        </template>
                    </el-table-column>

                    <el-table-column label="Last Activity" width="145">
                        <template slot-scope="scope">
                            <span class="sub-muted">{{ scope.row.last_activity_at || scope.row.created || "—" }}</span>
                        </template>
                    </el-table-column>

                    <el-table-column label="Actions" min-width="255" align="right">
                        <template slot-scope="scope">
                            <div class="row-actions">
                                <el-button size="mini" plain @click="openDossier(scope.row)">Dossier</el-button>
                                <el-button size="mini" plain @click="openEditModal(scope.row)">Edit</el-button>
                                <el-button size="mini" plain @click="openResetPwdModal(scope.row)">Password</el-button>
                                <el-button
                                    size="mini"
                                    type="danger"
                                    plain
                                    icon="el-icon-delete"
                                    :disabled="Number(scope.row.uid) === Number(currentUserId)"
                                    :title="Number(scope.row.uid) === Number(currentUserId) ? 'Cannot delete your own active account' : 'Delete user and artifacts'"
                                    @click="confirmDeleteUser(scope.row)"
                                ></el-button>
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
        <el-dialog title="Create PANDORA User Account" :visible.sync="createDialog.visible" width="500px" append-to-body>
            <el-form :model="createDialog.form" label-position="top" size="small">
                <el-row :gutter="12">
                    <el-col :xs="24" :sm="12">
                        <el-form-item label="Username *">
                            <el-input v-model="createDialog.form.username" placeholder="e.g. jdoe"></el-input>
                        </el-form-item>
                    </el-col>
                    <el-col :xs="24" :sm="12">
                        <el-form-item label="Role *">
                            <el-select v-model="createDialog.form.account_type" style="width: 100%">
                                <el-option label="Standard User" :value="2"></el-option>
                                <el-option label="Global Administrator" :value="1"></el-option>
                                <el-option label="Organization Admin" :value="3"></el-option>
                                <el-option label="Organization User" :value="4"></el-option>
                            </el-select>
                        </el-form-item>
                    </el-col>
                </el-row>
                <el-row :gutter="12">
                    <el-col :xs="24" :sm="12">
                        <el-form-item label="First Name *">
                            <el-input v-model="createDialog.form.first_name" placeholder="Jane"></el-input>
                        </el-form-item>
                    </el-col>
                    <el-col :xs="24" :sm="12">
                        <el-form-item label="Last Name *">
                            <el-input v-model="createDialog.form.last_name" placeholder="Doe"></el-input>
                        </el-form-item>
                    </el-col>
                </el-row>
                <el-form-item label="Email Address *">
                    <el-input v-model="createDialog.form.email" placeholder="jane.doe@institute.org"></el-input>
                </el-form-item>
                <el-form-item label="Initial Password * (min 6 characters)">
                    <el-input v-model="createDialog.form.password" type="password" show-password placeholder="Initial password"></el-input>
                </el-form-item>
            </el-form>
            <div v-if="createDialog.createdRecoveryKey" class="secret-callout">
                <div class="secret-callout__title">User Created — Personal Recovery Key Issued:</div>
                <div class="secret-callout__row">
                    <code>{{ createDialog.createdRecoveryKey }}</code>
                    <el-button size="mini" plain @click="copyCode(createDialog.createdRecoveryKey)">Copy</el-button>
                </div>
            </div>
            <span slot="footer">
                <el-button size="small" @click="createDialog.visible = false">Close</el-button>
                <el-button v-if="!createDialog.createdRecoveryKey" size="small" type="primary" :loading="createDialog.saving" @click="submitCreateUser">
                    Create Account
                </el-button>
            </span>
        </el-dialog>

        <!-- Edit User / Role / Status Dialog -->
        <el-dialog title="Edit User Account &amp; Privileges" :visible.sync="editDialog.visible" width="500px" append-to-body>
            <el-form :model="editDialog.form" label-position="top" size="small">
                <el-row :gutter="12">
                    <el-col :xs="24" :sm="12">
                        <el-form-item label="First Name">
                            <el-input v-model="editDialog.form.first_name"></el-input>
                        </el-form-item>
                    </el-col>
                    <el-col :xs="24" :sm="12">
                        <el-form-item label="Last Name">
                            <el-input v-model="editDialog.form.last_name"></el-input>
                        </el-form-item>
                    </el-col>
                </el-row>
                <el-form-item label="Email Address">
                    <el-input v-model="editDialog.form.email"></el-input>
                </el-form-item>
                <el-row :gutter="12">
                    <el-col :xs="24" :sm="12">
                        <el-form-item label="Platform Role">
                            <el-select v-model="editDialog.form.account_type" style="width: 100%" :disabled="Number(editDialog.form.uid) === Number(currentUserId)">
                                <el-option label="Global Administrator" :value="1"></el-option>
                                <el-option label="Standard User" :value="2"></el-option>
                                <el-option label="Organization Admin" :value="3"></el-option>
                                <el-option label="Organization User" :value="4"></el-option>
                            </el-select>
                        </el-form-item>
                    </el-col>
                    <el-col :xs="24" :sm="12">
                        <el-form-item label="Account Status">
                            <el-select v-model="editDialog.form.email_status" style="width: 100%" :disabled="Number(editDialog.form.uid) === Number(currentUserId)">
                                <el-option label="Active (Verified)" :value="1"></el-option>
                                <el-option label="Active (Unverified)" :value="0"></el-option>
                                <el-option label="Suspended (Block Login &amp; API)" :value="-1"></el-option>
                            </el-select>
                        </el-form-item>
                    </el-col>
                </el-row>
                <el-checkbox v-model="editDialog.form.rotate_recovery_key">
                    Generate &amp; rotate a new unique 32-character personal recovery key
                </el-checkbox>
            </el-form>
            <div v-if="editDialog.rotatedKey" class="secret-callout">
                <div class="secret-callout__title">New Personal Recovery Key:</div>
                <div class="secret-callout__row">
                    <code>{{ editDialog.rotatedKey }}</code>
                    <el-button size="mini" plain @click="copyCode(editDialog.rotatedKey)">Copy</el-button>
                </div>
            </div>
            <span slot="footer">
                <el-button size="small" @click="editDialog.visible = false">Close</el-button>
                <el-button size="small" type="primary" :loading="editDialog.saving" @click="submitEditUser">Save Changes</el-button>
            </span>
        </el-dialog>

        <!-- Password Reset Dialog -->
        <el-dialog :title="'Reset Password — @' + pwdDialog.username" :visible.sync="pwdDialog.visible" width="460px" append-to-body>
            <el-form label-position="top" size="small">
                <el-form-item label="New Password (leave blank to auto-generate a one-time temporary password)">
                    <el-input v-model="pwdDialog.password" type="password" show-password placeholder="Leave empty to auto-generate"></el-input>
                </el-form-item>
                <el-checkbox v-model="pwdDialog.revoke_sessions">
                    Revoke active sessions for this user (preserves your own session)
                </el-checkbox>
            </el-form>
            <div v-if="pwdDialog.tempPassword" class="secret-callout">
                <div class="secret-callout__title">Temporary Password (copy now — never stored in plaintext):</div>
                <div class="secret-callout__row">
                    <code>{{ pwdDialog.tempPassword }}</code>
                    <el-button size="mini" plain @click="copyCode(pwdDialog.tempPassword)">Copy</el-button>
                </div>
            </div>
            <span slot="footer">
                <el-button size="small" @click="pwdDialog.visible = false">Close</el-button>
                <el-button size="small" type="primary" :loading="pwdDialog.saving" @click="submitPasswordReset">Reset Password</el-button>
            </span>
        </el-dialog>

        <!-- Create Invite Code Dialog -->
        <el-dialog title="Generate Registration Invite Code" :visible.sync="inviteDialog.visible" width="460px" append-to-body>
            <el-form :model="inviteDialog.form" label-position="top" size="small">
                <el-form-item label="Label / Note">
                    <el-input v-model="inviteDialog.form.label" placeholder="e.g. Immunology Collaborators Q4"></el-input>
                </el-form-item>
                <el-form-item label="Custom Code (optional — leave blank to generate random INV-...)">
                    <el-input v-model="inviteDialog.form.code" placeholder="Auto-generate secure code"></el-input>
                </el-form-item>
                <el-row :gutter="12">
                    <el-col :xs="24" :sm="12">
                        <el-form-item label="Role Granted on Signup">
                            <el-select v-model="inviteDialog.form.assign_account_type" style="width: 100%">
                                <el-option label="Standard User" :value="2"></el-option>
                                <el-option label="Global Administrator" :value="1"></el-option>
                                <el-option label="Organization Admin" :value="3"></el-option>
                                <el-option label="Organization User" :value="4"></el-option>
                            </el-select>
                        </el-form-item>
                    </el-col>
                    <el-col :xs="24" :sm="12">
                        <el-form-item label="Max Uses (0 = unlimited)">
                            <el-input-number v-model="inviteDialog.form.max_uses" :min="0" :max="10000" style="width: 100%"></el-input-number>
                        </el-form-item>
                    </el-col>
                </el-row>
                <el-form-item label="Expiration">
                    <el-select v-model="inviteDialog.form.expires_in_days" style="width: 100%">
                        <el-option label="7 days" :value="7"></el-option>
                        <el-option label="30 days" :value="30"></el-option>
                        <el-option label="90 days" :value="90"></el-option>
                        <el-option label="Never expires" :value="0"></el-option>
                    </el-select>
                </el-form-item>
            </el-form>
            <span slot="footer">
                <el-button size="small" @click="inviteDialog.visible = false">Cancel</el-button>
                <el-button size="small" type="primary" :loading="inviteDialog.saving" @click="submitCreateInvite">Generate Invite</el-button>
            </span>
        </el-dialog>

        <!-- User Dossier & Active Sessions Drawer -->
        <el-dialog
            :title="dossier.user ? 'User Dossier — @' + dossier.user.username + ' (#' + dossier.user.uid + ')' : 'User Dossier'"
            :visible.sync="dossier.visible"
            width="760px"
            top="5vh"
            append-to-body
        >
            <div v-loading="dossier.loading">
                <div v-if="dossier.user" class="dossier-body">
                    <div class="dossier-summary-strip">
                        <div><strong>Name:</strong> {{ dossier.user.first_name }} {{ dossier.user.last_name }}</div>
                        <div><strong>Email:</strong> {{ dossier.user.email }}</div>
                        <div><strong>Role:</strong> {{ dossier.user.role_label }}</div>
                        <div><strong>Recovery Key:</strong> <code>{{ dossier.user.recovery_key_hint }}</code></div>
                    </div>

                    <div class="dossier-section-header">
                        <span>Active Sessions ({{ dossier.sessions.length }})</span>
                        <el-button
                            v-if="dossier.sessions.length > 0"
                            size="mini"
                            type="warning"
                            plain
                            @click="revokeAllUserSessions(dossier.user.uid)"
                        >
                            Revoke Non-Current Sessions
                        </el-button>
                    </div>
                    <el-table :data="dossier.sessions" size="mini" border style="width: 100%; margin-bottom: 14px;">
                        <el-table-column prop="id" label="Session ID" width="90"></el-table-column>
                        <el-table-column prop="token_preview" label="Token Prefix" width="145"></el-table-column>
                        <el-table-column prop="remote_ip" label="Remote IP" width="135"></el-table-column>
                        <el-table-column prop="created" label="Created" min-width="145"></el-table-column>
                        <el-table-column label="Action" width="125" align="right">
                            <template slot-scope="scope">
                                <el-tag v-if="scope.row.is_current_session" size="mini" type="success">Current Session</el-tag>
                                <el-button v-else size="mini" type="danger" plain @click="revokeSingleSession(scope.row.id)">Revoke</el-button>
                            </template>
                        </el-table-column>
                    </el-table>

                    <div class="dossier-section-header">
                        <span>Recent User Activity Stream ({{ dossier.recent_activity.length }})</span>
                    </div>
                    <div v-if="dossier.recent_activity.length === 0" class="empty-state-mini">No recent activity events recorded for this user.</div>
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
            adminUpdateInviteOrSettings({
                action: "update_settings",
                open_registration_enabled: this.regSettings.open_registration_enabled,
                allow_atomiclab_bypass: this.regSettings.allow_atomiclab_bypass,
            })
                .then(() => {
                    this.$message.success("Registration policy updated.");
                    this.$emit("mutated");
                })
                .catch(() => {
                    this.fetchInvitesAndPolicy();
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
            this.inviteDialog.saving = true;
            adminCreateInvite(this.inviteDialog.form)
                .then((res) => {
                    this.inviteDialog.saving = false;
                    var created = res && res.data && res.data.data ? res.data.data : null;
                    if (created && created.code) {
                        this.inviteDialog.visible = false;
                        this.showInvitesPanel = true;
                        this.fetchInvitesAndPolicy();
                        this.copyCode(created.code);
                        this.$emit("mutated");
                    }
                })
                .catch((err) => {
                    this.inviteDialog.saving = false;
                    this.notifyError(err, "Could not create invite code.");
                });
        },
        toggleInvite: function (inv) {
            adminUpdateInviteOrSettings({
                action: "toggle_invite",
                invite_id: inv.id,
                is_active: !inv.is_active,
            }).then(() => {
                this.fetchInvitesAndPolicy();
                this.$emit("mutated");
            });
        },
        deleteInvite: function (inv) {
            this.$confirm('Delete invite code "' + inv.code + '"?', "Delete Invite", { type: "warning" })
                .then(() => {
                    adminUpdateInviteOrSettings({ action: "delete_invite", invite_id: inv.id }).then(() => {
                        this.fetchInvitesAndPolicy();
                        this.$emit("mutated");
                    });
                })
                .catch(() => {});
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
            this.createDialog.saving = true;
            adminCreateUser(this.createDialog.form)
                .then((res) => {
                    this.createDialog.saving = false;
                    var d = res && res.data && res.data.data ? res.data.data : null;
                    if (d) {
                        this.createDialog.createdRecoveryKey = d.recovery_key || "";
                        this.$message.success('Created user "@' + d.username + '".');
                        this.fetchUsers();
                        this.$emit("mutated");
                    }
                })
                .catch((err) => {
                    this.createDialog.saving = false;
                    this.notifyError(err, "Failed to create user.");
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
            this.editDialog.saving = true;
            adminUpdateUser(this.editDialog.form)
                .then((res) => {
                    this.editDialog.saving = false;
                    var d = res && res.data && res.data.data ? res.data.data : null;
                    if (d && d.rotated_recovery_key) {
                        this.editDialog.rotatedKey = d.rotated_recovery_key;
                        this.editDialog.form.rotate_recovery_key = false;
                    } else {
                        this.editDialog.visible = false;
                    }
                    this.$message.success("User account updated.");
                    this.fetchUsers();
                    this.$emit("mutated");
                })
                .catch((err) => {
                    this.editDialog.saving = false;
                    this.notifyError(err, "Failed to update user.");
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
            this.pwdDialog.saving = true;
            adminResetUserPassword({
                uid: this.pwdDialog.uid,
                password: this.pwdDialog.password,
                revoke_sessions: this.pwdDialog.revoke_sessions,
            })
                .then((res) => {
                    this.pwdDialog.saving = false;
                    var d = res && res.data && res.data.data ? res.data.data : null;
                    if (d && d.temporary_password) {
                        this.pwdDialog.tempPassword = d.temporary_password;
                        this.$message.success("Temporary password generated.");
                    } else {
                        this.pwdDialog.visible = false;
                        this.$message.success("Password updated.");
                    }
                    this.fetchUsers();
                    this.$emit("mutated");
                })
                .catch((err) => {
                    this.pwdDialog.saving = false;
                    this.notifyError(err, "Password reset failed.");
                });
        },
        confirmDeleteUser: function (row) {
            this.$confirm(
                'Permanently delete user "@' +
                    row.username +
                    '" (#' +
                    row.uid +
                    "), including " +
                    row.queues_count +
                    " SIMON task(s) and " +
                    row.files_count +
                    " workspace/artifact file(s)? This cannot be undone.",
                "Delete User Account",
                {
                    confirmButtonText: "Delete Permanently",
                    cancelButtonText: "Cancel",
                    type: "error",
                }
            )
                .then(() => {
                    adminDeleteUser({ uid: row.uid })
                        .then(() => {
                            this.$message.success('Deleted user "@' + row.username + '".');
                            this.fetchUsers();
                            this.$emit("mutated");
                        })
                        .catch((err) => {
                            this.notifyError(err, "Failed to delete user.");
                        });
                })
                .catch(() => {});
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
            adminRevokeSessions({ session_id: sessionRowId })
                .then(() => {
                    this.$message.success("Session revoked.");
                    if (this.dossier.user) {
                        this.openDossier(this.dossier.user);
                    }
                    this.fetchUsers();
                    this.$emit("mutated");
                })
                .catch((err) => {
                    this.notifyError(err, "Could not revoke session.");
                });
        },
        revokeAllUserSessions: function (uid) {
            adminRevokeSessions({ uid: uid })
                .then((res) => {
                    var cnt = res && res.data && res.data.data ? res.data.data.revoked_count : 0;
                    this.$message.success("Revoked " + cnt + " session(s).");
                    if (this.dossier.user) {
                        this.openDossier(this.dossier.user);
                    }
                    this.fetchUsers();
                    this.$emit("mutated");
                })
                .catch((err) => {
                    this.notifyError(err, "Could not revoke sessions.");
                });
        },
        copyCode: function (txt) {
            copyTextToClipboard(txt).then((ok) => {
                if (ok) {
                    this.$message.success("Copied to clipboard.");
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
