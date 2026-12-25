import {formatWeight, getWeightDigits} from "@pos_container/app/utils/weight_utils.esm";
import {PosOrderline} from "@point_of_sale/app/models/pos_order_line";
import {_t} from "@web/core/l10n/translation";
import {formatCurrency} from "@web/core/currency";
import {formatFloat} from "@web/core/utils/numbers";
import {localization} from "@web/core/l10n/localization";
import {patch} from "@web/core/utils/patch";

patch(PosOrderline.prototype, {
    setup(vals) {
        super.setup(vals);

        this.gross_weight = vals.gross_weight ?? 0;
        this.gross_weight_mode = vals.gross_weight_mode ?? "auto";
        this.tare_weight = vals.tare_weight ?? 0;
        this.tare_mode = vals.tare_mode ?? false;
        this.is_manual_weight = vals.is_manual_weight ?? false;

        this.is_deposit_line = vals.is_deposit_line ?? false;

        this._inheritRefundWeighData(vals);
    },

    // Native refund creates the line without the tare/container fields, so a
    // refund line loses its weighing breakdown. Inherit it from the refunded
    // line. Weights stay positive magnitudes (the refund sign is on the qty),
    // matching the backend copy() and the non-negative weight constraints.
    _inheritRefundWeighData(vals) {
        const source = this.refunded_orderline_id;
        if (
            !source ||
            vals.tare_weight !== undefined ||
            vals.container_id !== undefined
        ) {
            return;
        }
        this.tare_weight = source.tare_weight || 0;
        this.tare_mode = source.tare_mode ?? false;
        this.gross_weight_mode = source.gross_weight_mode ?? "auto";
        this.gross_weight = source.gross_weight || 0;
        if (source.container_id) {
            this.container_id = source.container_id;
        }
    },

    setWeighData(weighData) {
        if (!weighData) return;

        this.gross_weight = weighData.grossWeight ?? this.gross_weight ?? 0;
        this.gross_weight_mode =
            weighData.grossWeightMode ?? this.gross_weight_mode ?? "auto";
        this.tare_weight = weighData.tareWeight ?? this.tare_weight ?? 0;
        this.tare_mode = weighData.tareMode ?? this.tare_mode ?? false;
        this.is_manual_weight =
            weighData.isManualWeight ?? this.is_manual_weight ?? false;

        if (weighData.container !== undefined) {
            this.container_id = weighData.container || false;
        }
    },

    getTare() {
        return this.tare_weight || 0;
    },

    hasTare() {
        return this.getTare() > 0;
    },

    _isWeighedProduct() {
        const product = this.product_id;
        if (!product) return false;

        if (product.to_weight) return true;

        const uom = product.uom_id;
        if (uom) {
            const weightUnits = ["kg", "g", "lb", "oz", "kilogram", "gram"];
            const uomName = (uom.name || "").toLowerCase();
            return weightUnits.some((unit) => uomName.includes(unit));
        }

        return false;
    },

    getDisplayData() {
        const vals = super.getDisplayData();

        if (!this.order_id) {
            return vals;
        }
        vals.isWeighed = this._isWeighedProduct();
        this._setTareDisplayData(vals);
        if (vals.isWeighed) {
            this._setWeighedDisplayData(vals);
        }
        return vals;
    },

    _setTareDisplayData(vals) {
        const hasTare =
            (this.tare_weight && this.tare_weight > 0) ||
            (this.gross_weight && this.gross_weight > 0);

        if (!hasTare) {
            vals.hasTare = false;
            return;
        }

        const netWeight = this.get_quantity();
        const tareWeight = this.tare_weight || 0;
        const grossWeight = this.gross_weight || netWeight + tareWeight;

        vals.hasTare = true;
        vals.tareWeight = formatWeight(tareWeight, this.models);
        vals.grossWeight = formatWeight(grossWeight, this.models);
        vals.netWeight = formatWeight(netWeight, this.models);
        vals.unitName = this.product_id?.uom_id?.name || "kg";

        this._setWeighingMode(vals);
    },

    _setWeighingMode(vals) {
        const isManualWeighing =
            this.gross_weight_mode === "manual" || this.tare_mode === "manual";

        vals.weighingMode = isManualWeighing ? _t("manual") : _t("automatic");
    },

    _setWeighedDisplayData(vals) {
        const netWeight = this.get_quantity();

        vals.netWeight = vals.netWeight || formatWeight(netWeight, this.models);

        const decimalPoint = localization.decimalPoint || ",";
        const formattedQty = formatFloat(netWeight, {
            digits: [0, getWeightDigits(this.models)],
        });
        const qtyParts = formattedQty.split(decimalPoint);

        vals.unitPart = qtyParts[0];
        vals.decimalPart = decimalPoint + (qtyParts[1] || "000");

        const unitPrice = this.price_unit;
        vals.unitPriceRaw = unitPrice;
        vals.unitPriceFormatted = formatCurrency(unitPrice, this.currency?.id);
    },

    can_be_merged_with(orderline) {
        if (this.hasTare() || orderline.hasTare?.()) {
            return false;
        }
        return super.can_be_merged_with(orderline);
    },
});
