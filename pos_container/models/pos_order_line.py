from odoo import api, fields, models
from odoo.exceptions import ValidationError

MAX_GROSS_WEIGHT_KG = 100.0
MAX_TARE_WEIGHT_KG = 10.0
MIN_WEIGHT_KG = 0.0


class PosOrderLine(models.Model):
    _inherit = "pos.order.line"

    gross_weight = fields.Float(
        string="Gross Weight (kg)",
        digits=(12, 3),
        help="Gross weight before tare deduction",
    )
    gross_weight_mode = fields.Selection(
        [
            ("auto", "Automatic"),
            ("manual", "Manual"),
        ],
        default="auto",
    )

    tare_weight = fields.Float(
        string="Tare (kg)", digits=(12, 3), help="Tare weight (container)"
    )
    tare_mode = fields.Selection(
        [
            ("auto", "Automatic"),
            ("manual", "Manual"),
        ]
    )
    container_id = fields.Many2one(
        "pos.container", ondelete="set null", help="Container used for automatic tare"
    )

    is_deposit_line = fields.Boolean(
        string="Deposit Line",
        default=False,
        help="Indicates that this line is an automatic deposit",
    )

    is_manual_weight = fields.Boolean(
        string="Manual Weight",
        compute="_compute_is_manual_weight",
        store=True,
        help="Indicates whether the weight or tare was entered manually",
    )

    @api.depends("gross_weight_mode", "tare_mode")
    def _compute_is_manual_weight(self):
        for line in self:
            line.is_manual_weight = (
                line.gross_weight_mode == "manual" or line.tare_mode == "manual"
            )

    @api.constrains("gross_weight")
    def _check_gross_weight_limits(self):
        """Validate gross weight is within plausible limits."""
        for line in self:
            if line.gross_weight is None:
                continue
            if line.gross_weight < MIN_WEIGHT_KG:
                raise ValidationError(
                    self.env._(
                        "The gross weight cannot be negative. "
                        "Current value: %(value).3f kg",
                        value=line.gross_weight,
                    )
                )
            if line.gross_weight > MAX_GROSS_WEIGHT_KG:
                raise ValidationError(
                    self.env._(
                        "The gross weight exceeds the maximum limit of %(max).1f kg. "
                        "Current value: %(value).3f kg. "
                        "Make sure you did not enter a value in grams.",
                        max=MAX_GROSS_WEIGHT_KG,
                        value=line.gross_weight,
                    )
                )

    @api.constrains("tare_weight")
    def _check_tare_weight_limits(self):
        """Validate tare weight is within plausible limits."""
        for line in self:
            if line.tare_weight is None:
                continue
            if line.tare_weight < MIN_WEIGHT_KG:
                raise ValidationError(
                    self.env._(
                        "The tare cannot be negative. " "Current value: %(value).3f kg",
                        value=line.tare_weight,
                    )
                )
            if line.tare_weight > MAX_TARE_WEIGHT_KG:
                raise ValidationError(
                    self.env._(
                        "The tare exceeds the maximum limit of %(max).1f kg. "
                        "Current value: %(value).3f kg",
                        max=MAX_TARE_WEIGHT_KG,
                        value=line.tare_weight,
                    )
                )

    @api.model
    def _load_pos_data_fields(self, config_id):
        """Add the weighing fields to the data loaded into the POS."""
        fields_list = super()._load_pos_data_fields(config_id)
        fields_list.extend(
            [
                "gross_weight",
                "gross_weight_mode",
                "tare_weight",
                "tare_mode",
                "is_manual_weight",
                "container_id",
                "is_deposit_line",
            ]
        )
        return fields_list

    def get_gross_weight(self):
        """Return the gross weight (quantity + tare)."""
        self.ensure_one()
        return self.qty + (self.tare_weight or 0.0)
