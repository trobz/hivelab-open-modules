import {Component} from "@odoo/owl";
import {ContainerListPopup} from "../container_list_popup/container_list_popup.esm";
import {makeAwaitable} from "@point_of_sale/app/store/make_awaitable_dialog";
import {showPendingContainerNotification} from "../../utils/weight_utils.esm";
import {usePos} from "@point_of_sale/app/store/pos_hook";
import {useService} from "@web/core/utils/hooks";

export class ContainerButton extends Component {
    static template = "pos_container.ContainerButton";
    static props = {
        class: {type: String, optional: true},
    };

    setup() {
        this.pos = usePos();
        this.dialog = useService("dialog");
        this.notification = useService("notification");
        this.pendingContainer = useService("pending_container");
    }

    async onClick() {
        const containers = this.pos.models["pos.container"]?.getAll() || [];
        const selectedContainer = await makeAwaitable(this.dialog, ContainerListPopup, {
            containers,
        });

        if (selectedContainer) {
            this._applyContainer(selectedContainer);
        }
    }

    _applyContainer(container) {
        this.pendingContainer.set(container);
        showPendingContainerNotification(
            container,
            this.notification,
            this.pos.data.models
        );
    }
}
