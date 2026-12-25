import {_t} from "@web/core/l10n/translation";
import {formatFloat} from "@web/core/utils/numbers";

export function getWeightDigits(posModels) {
    const dp = posModels["decimal.precision"]?.find(
        (d) => d.name === "Product Unit of Measure"
    );
    return dp?.digits ?? 3;
}

export function formatWeight(weight, posModels) {
    return formatFloat(weight || 0, {digits: [0, getWeightDigits(posModels)]});
}

export function showPendingContainerNotification(container, notification, posModels) {
    notification.add(_t("Container pending for the next weighed product"), {
        type: "info",
        sticky: false,
        title: _t("%(name)s (%(tare)s kg)", {
            name: container.name,
            tare: formatWeight(container.tare, posModels),
        }),
    });
}

export function showUnknownContainerNotification(barcode, notification) {
    notification.add(_t("Unknown container barcode: %(barcode)s", {barcode}), {
        type: "warning",
        sticky: false,
        title: _t("Container not found"),
    });
}
