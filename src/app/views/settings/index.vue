<template>
    <div class="app-container settings-container" v-loading="requestLoading" :element-loading-text="$t('globals.page_loading')">
        <el-row :gutter="20" class="settings-row">
            <!-- AVATAR -->
            <el-col :xs="24" :sm="24" :md="6" :lg="4" class="settings-col">
                <el-card class="avatar-card">
                    <img :src="user_settings_server_address_backend + '/backend/user/avatar?id=' + user_id + '&size=256'" class="avatar-image" alt="User avatar" />
                </el-card>
            </el-col>
            <!-- ACTION BOXES -->
            <el-col :xs="24" :sm="24" :md="18" :lg="10" class="settings-col">
                <el-card class="box-card">
                    <div slot="header" class="clearfix">
                        <span>{{ $t("views.settings.account_information.title") }} & {{ $t("views.settings.profile_information.title") }}</span>
                    </div>
                    <div>
                        <el-form size="large" ref="settingsForm" :model="settingsForm" :label-position="isMobile ? 'top' : 'right'" :label-width="isMobile ? 'auto' : '155px'">
                            <!-- Account Information Section -->
                            <div>
                                <el-form-item :label="$t('views.settings.account_information.username')">
                                    <el-input name="username" type="text" prop="username" v-model="settingsForm.username" disabled></el-input>
                                </el-form-item>
                                <el-form-item :label="$t('views.settings.account_information.email_address')">
                                    <el-input name="email_address" type="text" prop="email" v-model="settingsForm.email" disabled></el-input>
                                </el-form-item>
                            </div>
                            <!-- Profile Information Section -->
                            <div style="margin-top: 15px">
                                <el-form-item :label="$t('views.settings.profile_information.first_name')">
                                    <el-input name="first_name" type="text" prop="first_name" v-model="settingsForm.first_name"></el-input>
                                </el-form-item>
                                <el-form-item :label="$t('views.settings.profile_information.last_name')">
                                    <el-input name="last_name" type="text" prop="last_name" v-model="settingsForm.last_name"></el-input>
                                </el-form-item>
                                <el-form-item :label="$t('views.settings.profile_information.phone')">
                                    <el-input name="phone" type="text" prop="phone" v-model="settingsForm.phone"></el-input>
                                </el-form-item>
                                <el-form-item :label="$t('views.settings.profile_information.llm_api_key.title')">
                                    <el-input name="llm_api_key" type="text" prop="llm_api_key" v-model="settingsForm.llm_api_key"></el-input>
                                </el-form-item>
                                <el-form-item :label="$t('views.settings.profile_information.llm_api_endpoint.title')">
                                    <el-input name="llm_api_endpoint" type="text" prop="llm_api_endpoint" v-model="settingsForm.llm_api_endpoint"></el-input>
                                </el-form-item>
                                <el-form-item :label="$t('views.settings.profile_information.registration_key.title')">
                                    <el-input :maxlength="32" name="registration_key" type="text" prop="registration_key" v-model="settingsForm.registration_key"></el-input>
                                </el-form-item>
                            </div>
                        </el-form>
                        <!-- Action Buttons -->
                        <div class="settings-card-actions">
                            <el-button size="large" type="primary" :disabled="$config.name == 'production' && $config.isDemoServer == true" @click="updateProfile">
                                {{ $t("views.settings.profile_information.save_button") }}
                            </el-button>
                        </div>
                    </div>
                </el-card>
            </el-col>
            <!-- ACTION BOXES -->
            <el-col :xs="24" :sm="24" :md="24" :lg="10" class="settings-col">
                <el-card class="box-card">
                    <div slot="header" class="clearfix"><span>System debugging</span></div>
                    <div class="debug-actions">
                        <el-button size="medium" type="primary" :disabled="$config.isDemoServer == true" @click="triggerSystemUpdate">Update</el-button>
                        <div class="debug-log-buttons">
                            <el-button size="medium" type="primary" :disabled="$config.isDemoServer == true" @click="generateSystemLogFile">System log file</el-button>
                            <el-button size="medium" type="primary" :disabled="$config.isDemoServer == true" @click="generateBrowserLogFile">Browser log file</el-button>
                        </div>
                    </div>
                </el-card>
                <el-card class="box-card" style="margin-top: 15px">
                    <div slot="header" class="clearfix">
                        <span>{{ $t("views.settings.danger_area.title") }}</span>
                    </div>
                    <div class="settings-card-actions">
                        <el-button size="medium" type="danger" :disabled="$config.name == 'production' && $config.isDemoServer == true" @click="deleteAccount">
                            {{ $t("views.settings.danger_area.delete_button") }}
                        </el-button>
                    </div>
                </el-card>
            </el-col>
        </el-row>
        <div class="settings-version-footer">
            Version information:
            <br />
            PANDORA {{ packageVersion }} ({{ packageEnviroment }})
            <br />
            Developed by the
            <a href="https://atomic-lab.org" target="_blank">aTomic Lab</a>.
        </div>
    </div>
</template>
<script>
import NProgress from "nprogress"; // progress bar
import { mapGetters } from "vuex";
import {
    userDetials as ApiBackendUserDetails,
    systemUpdate as ApiSystemUpdate,
    generateSystemLogFileDownloadLink as ApiGenerateSystemLogFileDownloadLink,
    updateUserProfile
} from "@/api/backend";
import { downloadItemsTemplate } from "@/utils/templates.js";
import responsiveMixin from "@/utils/responsiveMixin";

export default {
    name: "UserSettings",
    mixins: [responsiveMixin],
    props: {
        startIndex: {
            default: 0,
            type: [Number, String],
        },
    },
    components: {},
    data() {
        return {
            requestLoading: false,
            settingsForm: {
                username: null,
                email_status: null,
                created: null,
                first_name: null,
                last_name: null,
                email: null,
                phone: null,
                llm_api_key: null,
                llm_api_endpoint: null,
                registration_key: null,
                profile_picture: null,
                account_type: null,
                oid: null,
            },
        };
    },
    mounted() {
        console.log("mounted: settings");

        if (this.settingsForm.username === null) {
            this.getUserDetails();
        }
    },
    computed: {
        ...mapGetters(["packageVersion", "packageEnviroment", "user_id", "user_settings_server_address_backend"]),
        systemUpdate: {
            get() {
                return this.$store.getters.systemUpdate;
            },
            set(value) {
                this.$store.dispatch("setSystemUpdate", value);
            },
        },
    },
    methods: {
        downloadText(filename, text, type = "text/plain") {
            // Create an invisible A element
            const a = document.createElement("a");
            a.style.display = "none";
            document.body.appendChild(a);

            // Set the HREF to a Blob representation of the data to be downloaded
            a.href = window.URL.createObjectURL(new Blob([text], { type }));

            // Use download attribute to set set desired file name
            a.setAttribute("download", filename);

            // Trigger the download by simulating click
            a.click();

            // Cleanup
            window.URL.revokeObjectURL(a.href);
            document.body.removeChild(a);
        },
        getUserDetails() {
            this.requestLoading = true;
            ApiBackendUserDetails()
                .then((response) => {
                    if (response.data.success === true) {
                        this.settingsForm = response.data.message;
                    } else {
                        console.log("Could not get user details. Please try again latter.");
                    }
                    this.requestLoading = false;
                })
                .catch((error) => {
                    console.log(error);
                    this.requestLoading = false;
                });
        },
        deleteAccount() {
            this.$message({
                type: "info",
                message: "Not available in this version",
            });
        },
        async updateProfile() {
            try {
                this.requestLoading = true;

                // Call updateUserProfile API function with form data
                const response = await updateUserProfile({
                    first_name: this.settingsForm.first_name,
                    last_name: this.settingsForm.last_name,
                    phone: this.settingsForm.phone,
                    llm_api_key: this.settingsForm.llm_api_key,
                    llm_api_endpoint: this.settingsForm.llm_api_endpoint,
                    registration_key: this.settingsForm.registration_key
                });

                // Handle response
                if (response.data.success) {
                    this.$message({
                        type: "success",
                        message: "Profile updated successfully!",
                    });
                } else {
                    this.$message({
                        type: "error",
                        message: "Failed to update profile: " + response.data.message,
                    });
                }
            } catch (error) {
                console.error("Error updating profile:", error);
                this.$message({
                    type: "error",
                    message: "An error occurred while updating your profile.",
                });
            } finally {
                this.requestLoading = false;
            }
        },
        generateSystemLogFile() {
            this.requestLoading = true;
            ApiGenerateSystemLogFileDownloadLink({})
                .then((response) => {
                    if (response.data.success === true && response.data.message.length > 0) {
                        this.$alert(downloadItemsTemplate(response.data.message), "Download links", {
                            dangerouslyUseHTMLString: true,
                            callback: (action) => {},
                        });
                    }
                    this.requestLoading = false;
                })
                .catch((error) => {
                    console.log(error);
                    this.requestLoading = false;
                });
        },
        generateBrowserLogFile() {
            if (typeof console.everything !== "undefined") {
                if (console.everything.length > 0) {
                    let browserLog = JSON.stringify(console.everything);
                    this.downloadText("browser.log", browserLog);
                } else {
                    this.$message({
                        type: "info",
                        message: "Browser log is empty",
                    });
                }
            } else {
                this.$message({
                    type: "info",
                    message: "not found",
                });
            }
        },
        triggerSystemUpdate() {
            this.$confirm(
                    "This operation can permanently destroy all your data and settings. The process may take a few minutes.",
                    "Update PANDORA to the latest version?", {
                        confirmButtonText: "OK",
                        cancelButtonText: "Cancel",
                        type: "warning",
                    }
                )
                .then(() => {
                    this.systemUpdate = true;

                    ApiSystemUpdate()
                        .then(response => {
                            this.$message({
                                type: response.data.success === true ? "success" : "error",
                                message: response.data.message,
                            });
                            this.systemUpdate = false;
                            // refresh page with 2 seconds timeout
                            setTimeout(() => {
                                window.location.reload();
                            }, 3000);
                        })
                        .catch(error => {
                            // Handle any errors that occur during the update process
                            console.error("System update failed:", error);

                            this.$message({
                                type: "error",
                                message: "System update failed.",
                            });
                            this.systemUpdate = false;
                        });
                })
                .catch(() => {
                    // This block is executed if the user cancels the update
                    this.$message({
                        type: "info",
                        message: "Update canceled",
                    });
                });
        }

    }
};

</script>
<style rel="stylesheet/scss" lang="scss" scoped>
.settings-container {
    .settings-col {
        margin-bottom: 16px;
    }

    .avatar-card {
        text-align: center;
    }

    .avatar-image {
        display: block;
        margin: 0 auto;
        width: 100%;
        max-width: 180px;
        height: auto;
        border-radius: 4px;
    }

    .settings-card-actions {
        text-align: right;
        margin-top: 15px;
    }

    .debug-actions {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: space-between;
        gap: 10px;

        .debug-log-buttons {
            display: flex;
            flex-wrap: wrap;
            gap: 10px;
        }

        .el-button {
            margin-left: 0 !important;
        }
    }

    .settings-version-footer {
        position: fixed;
        bottom: calc(15px + env(safe-area-inset-bottom));
        right: 15px;
        color: #781717;
        font-size: 13px;
        text-align: right;
        line-height: 1.45;
    }
}

@media (max-width: 1023px) {
    .settings-container {
        .settings-version-footer {
            position: static;
            margin-top: 12px;
            padding: 8px 4px;
            text-align: center;
        }
    }
}

@media (max-width: 767px) {
    .settings-container {
        .avatar-image {
            max-width: 120px;
        }

        .settings-card-actions .el-button {
            width: 100%;
        }

        .debug-actions {
            flex-direction: column;
            align-items: stretch;

            .debug-log-buttons {
                flex-direction: column;
            }

            .el-button {
                width: 100%;
            }
        }
    }
}
</style>
