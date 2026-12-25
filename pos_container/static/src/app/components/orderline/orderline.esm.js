import {Orderline} from "@point_of_sale/app/generic_components/orderline/orderline";

Object.assign(Orderline.props.line.shape, {
    isWeighed: {type: Boolean, optional: true},
    hasTare: {type: Boolean, optional: true},
    grossWeight: {type: String, optional: true},
    tareWeight: {type: String, optional: true},
    netWeight: {type: String, optional: true},
    unitName: {type: String, optional: true},
    weighingMode: {type: String, optional: true},
    unitPart: {type: String, optional: true},
    decimalPart: {type: String, optional: true},
    unitPriceRaw: {type: Number, optional: true},
    unitPriceFormatted: {type: String, optional: true},
});
