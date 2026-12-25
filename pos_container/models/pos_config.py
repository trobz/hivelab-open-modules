from odoo import fields, models


class PosConfig(models.Model):
    _inherit = "pos.config"

    deposit_product_id = fields.Many2one(
        "product.product",
        help="Product used to invoice the deposit of reusable containers",
    )
