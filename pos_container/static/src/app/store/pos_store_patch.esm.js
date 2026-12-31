import {PosStore} from "@point_of_sale/app/store/pos_store";
import {ScaleScreen} from "@point_of_sale/app/screens/scale_screen/scale_screen";
import {getWeightDigits} from "../utils/weight_utils.esm";
import {makeAwaitable} from "@point_of_sale/app/store/make_awaitable_dialog";
import {patch} from "@web/core/utils/patch";
import {roundDecimals} from "@web/core/utils/numbers";

/**
 * Patch du PosStore pour:
 * - Ouvrir le ScaleScreen patché pour la pesée avec tare/contenant
 * - Associer le contenant à la ligne de commande
 * - Appliquer automatiquement la tare du contenant en attente (mode sans balance)
 * - Stocker les données de pesée enrichies sur les lignes de commande
 *
 * Quand pos_hash_cert est installé, son propre patch de weighProduct()
 * surcharge celui-ci (ouvre CertifiedScaleScreen à la place).
 */
patch(PosStore.prototype, {
    async setup() {
        await super.setup(...arguments);
        // Temporary storage for weighing data
        this._lastWeighData = null;
    },

    /**
     * Ouvre le ScaleScreen (patché par pos_container) pour peser un produit.
     * Capture le payload enrichi (poids brut, tare, mode, contenant).
     *
     * Quand pos_hash_cert est installé, ce weighProduct() est surchargé
     * pour ouvrir CertifiedScaleScreen à la place.
     */
    async weighProduct() {
        const result = await makeAwaitable(this.env.services.dialog, ScaleScreen);

        if (result && typeof result === "object" && result.weight !== undefined) {
            this._lastWeighData = {
                grossWeight: result.grossWeight ?? 0,
                grossWeightMode: result.grossWeightMode ?? "auto",
                tareWeight: result.tareWeight ?? 0,
                tareMode: result.tareMode ?? "auto",
                isManualWeight: result.isManualWeight ?? false,
                container: result.container ?? undefined,
            };
            return result.weight;
        }

        this._lastWeighData = null;
        return result ?? 0;
    },

    /**
     * Vérifie si la balance électronique est disponible (config + connexion).
     * @returns {Boolean}
     */
    _isScaleAvailable() {
        if (!this.config.iface_electronic_scale) {
            return false;
        }
        const hwProxy = this.hardwareProxy;
        if (!hwProxy || hwProxy.connectionInfo?.status !== "connected") {
            return false;
        }
        return hwProxy.connectionInfo.drivers?.scale?.status === "connected";
    },

    /**
     * Override addLineToOrder pour:
     * - Appliquer la tare du contenant en attente si pas de balance
     * - Associer le contenant à la ligne créée
     */
    async addLineToOrder(vals, order, opts = {}, configure = true) {
        const productTemplate = this._getProductTemplate(vals);
        const isToWeight = productTemplate?.to_weight;
        const scaleAvailable = this._isScaleAvailable();

        this._handlePendingContainer(vals, isToWeight, configure, scaleAvailable);

        if (isToWeight && configure) {
            this._prepareScaleProduct(productTemplate);
        }

        const line = await super.addLineToOrder(vals, order, opts, configure);

        this._applyContainerToLine(line);
        this._applyWeighDataToLine(line);
        await this._addContainerDepositLine(line, order);

        return line;
    },

    _getProductTemplate(vals) {
        let product = vals.product_id;
        if (typeof product === "number") {
            product = this.data.models["product.product"].get(product);
        }
        return product;
    },

    _handlePendingContainer(vals, isToWeight, configure, scaleAvailable) {
        const pendingContainer = this.env.services.pending_container?.get();
        if (
            isToWeight &&
            configure &&
            !this.config.iface_electronic_scale &&
            pendingContainer
        ) {
            const tare = pendingContainer.tare || 0;
            const defaultQty = vals.qty ?? 1;
            const digits = getWeightDigits(this.data.models);

            vals.qty = roundDecimals(Math.max(0, defaultQty - tare), digits);

            this.env.services.pos_scale?.setTareWithContainer(tare, pendingContainer);
            this.env.services.pending_container.consume();
            return;
        }

        if (isToWeight) {
            return;
        }

        if (pendingContainer) {
            this.env.services.pending_container.clear();
        }
    },

    _prepareScaleProduct(productTemplate) {
        const scaleService = this.env.services.pos_scale;

        if (scaleService) {
            scaleService.product = {
                name: productTemplate.display_name || "Produit",
                unitOfMeasure: productTemplate.uom_id?.name || "kg",
                decimalAccuracy: getWeightDigits(this.data.models),
                unitPrice: productTemplate.list_price || 0,
            };
        }
    },

    _applyContainerToLine(line) {
        const scaleService = this.env.services.pos_scale;

        if (line && scaleService?.currentContainer) {
            const container = scaleService.consumeContainer();

            if (container) {
                line.container_id = container;
                line.tare_weight = container.tare;
                line.tare_mode = "auto";
            }
        }
    },

    _applyWeighDataToLine(line) {
        if (!line || !this._lastWeighData) {
            return;
        }

        if (line.setWeighData) {
            line.setWeighData(this._lastWeighData);
        } else {
            line.gross_weight = this._lastWeighData.grossWeight ?? 0;
            line.gross_weight_mode = this._lastWeighData.grossWeightMode ?? "auto";
            line.tare_weight = this._lastWeighData.tareWeight ?? 0;
            line.tare_mode = this._lastWeighData.tareMode ?? "auto";
            line.is_manual_weight = this._lastWeighData.isManualWeight ?? false;
        }

        this._lastWeighData = null;
    },

    async _addContainerDepositLine(line, order) {
        if (!line || line.is_deposit_line) {
            return;
        }
        const existing = order.lines.find(
            (l) => l.is_deposit_line && l.deposit_for_line_uuid === line.uuid
        );

        const container = line.container_id;
        const depositProduct = this.config.deposit_product_id;
        if (!container || !depositProduct) {
            if (existing) {
                order.removeOrderline(existing);
            }
            return;
        }

        const depositAmount = container.deposit_amount || 0;
        const price =
            container.state === "with_customer" ? -depositAmount : depositAmount;

        if (existing) {
            existing.price_unit = price;
            existing.container_id = container;
            return;
        }

        const depositLine = await this.addLineToOrder(
            {product_id: depositProduct, qty: 1, price_unit: price},
            order,
            {},
            false
        );
        if (depositLine) {
            depositLine.is_deposit_line = true;
            depositLine.container_id = container;
            depositLine.deposit_for_line_uuid = line.uuid;
        }
    },
});
