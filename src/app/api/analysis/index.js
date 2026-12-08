/*
* @Author: LogIN-
* @Date:   2018-03-22 13:10:16
* @Last Modified by:   LogIN-
* @Last Modified time: 2019-01-29 13:01:27
*/
import request from "@/utils/request";
const baseUrlPath = "/analysis";

export function submitSimonJobAnalysis(formData, extraConfig) {
    return request(
        Object.assign(
            {
                url: baseUrlPath + "/queue/submit-job",
                method: "POST",
                data: formData,
            },
            extraConfig
        )
    );
}

export function fetchSamrFormOptions(extraConfig) {
    return request(
        Object.assign(
            {
                url: baseUrlPath + "/other/sam/render-options",
                method: "GET",
            },
            extraConfig
        )
    );
}

export function submitSAMJob(query, extraConfig) {
    return request(
        Object.assign(
            {
                url: baseUrlPath + "/other/sam/render-plot",
                method: "GET",
                params: query,
            },
            extraConfig
        )
    );
}

// <!-- CATBOOST functions -->
export function fetchCatBoostFormOptions(extraConfig) {
    return request(
        Object.assign(
            {
                url: baseUrlPath + "/other/predict/catboost/renderOptions",
                method: "GET",
            },
            extraConfig
        )
    );
}

export function submitCatBoostJob(query, extraConfig) {
    return request(
        Object.assign(
            {
                url: baseUrlPath + "/other/predict/catboost/submit",
                method: "GET",
                params: query,
            },
            extraConfig
        )
    );
}
