from odoo import fields, models


class BarcodeRule(models.Model):
    _inherit = "barcode.rule"

    type = fields.Selection(
        selection_add=[("container", "Container")],
        ondelete={"container": "set default"},
    )
