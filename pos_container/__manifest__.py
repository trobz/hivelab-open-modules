{
    "name": "POS Container Management",
    "version": "18.0.1.0.0",
    "author": "Mayam, Odoo Community Association (OCA)",
    "website": "https://github.com/OCA/pos",
    "license": "LGPL-3",
    "category": "Sales/Point of Sale",
    "summary": "Management of reusable containers for the POS",
    "depends": [
        "point_of_sale",
        "barcodes",
        "uom",
    ],
    "post_init_hook": "_init_barcode_sequence",
    "data": [
        "security/ir.model.access.csv",
        "security/pos_container_security.xml",
        "data/barcode_rule.xml",
        "data/config_data.xml",
        "views/pos_container_views.xml",
        "views/pos_container_menuitem.xml",
        "views/pos_order_views.xml",
        "views/res_config_settings_views.xml",
    ],
    "assets": {
        "point_of_sale._assets_pos": [
            "pos_container/static/src/**/*",
        ],
        "web.assets_unit_tests": [
            "pos_container/static/tests/**/*",
        ],
    },
    "installable": True,
    "application": False,
}
