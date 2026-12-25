from odoo import api, fields, models
from odoo.exceptions import ValidationError


class PosContainer(models.Model):
    _name = "pos.container"
    _inherit = ["pos.load.mixin"]
    _description = "Reusable Container"
    _order = "name"

    # -------------------------------------------------------------------------
    # EAN13 Barcode Helpers
    # -------------------------------------------------------------------------

    @staticmethod
    def _compute_ean13_check_digit(barcode_12):
        """Compute the EAN13 check digit for the first 12 digits.

        The EAN-13 algorithm:
        - Odd positions (1,3,5...): weight 1
        - Even positions (2,4,6...): weight 3
        - Check digit = (10 - (sum % 10)) % 10
        """
        if len(barcode_12) != 12 or not barcode_12.isdigit():
            return None
        total = 0
        for i, digit in enumerate(barcode_12):
            weight = 1 if i % 2 == 0 else 3
            total += int(digit) * weight
        return (10 - (total % 10)) % 10

    @staticmethod
    def _is_valid_ean13(barcode):
        """Check whether an EAN13 barcode is valid (correct check digit)."""
        if len(barcode) != 13 or not barcode.isdigit():
            return False
        expected_check = PosContainer._compute_ean13_check_digit(barcode[:12])
        return expected_check == int(barcode[12])

    # -------------------------------------------------------------------------
    # Fields
    # -------------------------------------------------------------------------

    name = fields.Char(help="Container name (e.g. 500ml Jar)")
    barcode = fields.Char(
        size=13,
        index=True,
        copy=False,
        help="Valid EAN13, must start with 049",
    )
    tare = fields.Float(
        string="Tare (kg)",
        required=True,
        digits=(12, 3),
        help="Weight of the empty container in kilograms",
    )
    deposit_amount = fields.Float(
        string="Deposit",
        digits="Product Price",
        default=0.0,
        help="Deposit amount in euros",
    )
    state = fields.Selection(
        [
            ("in_store", "In Store"),
            ("with_customer", "With Customer"),
        ],
        string="Status",
        default="in_store",
    )

    _sql_constraints = [
        (
            "barcode_unique",
            "UNIQUE(barcode)",
            "A container with this barcode already exists!",
        ),
    ]

    @api.constrains("barcode")
    def _check_barcode_prefix(self):
        """Check that the barcode is a valid EAN13 with the 049 prefix."""
        for record in self:
            if not record.barcode:
                raise ValidationError(self.env._("The barcode is required."))

            if not record.barcode.startswith("049"):
                raise ValidationError(
                    self.env._(
                        'The barcode must start with "049". '
                        "Current barcode: %(barcode)s",
                        barcode=record.barcode,
                    )
                )
            if len(record.barcode) != 13:
                raise ValidationError(
                    self.env._(
                        "The barcode must be exactly 13 characters long (EAN13). "
                        "Current length: %(length)s",
                        length=len(record.barcode),
                    )
                )
            if not record.barcode.isdigit():
                raise ValidationError(
                    self.env._("The barcode must contain only digits.")
                )
            if not self._is_valid_ean13(record.barcode):
                expected_check = self._compute_ean13_check_digit(record.barcode[:12])
                raise ValidationError(
                    self.env._(
                        "The EAN13 barcode is invalid (incorrect check digit). "
                        "Current code: %(barcode)s, expected last digit: %(check)s",
                        barcode=record.barcode,
                        check=expected_check,
                    )
                )

    @api.constrains("tare")
    def _check_tare_positive(self):
        """Check that the tare is positive."""
        for record in self:
            if record.tare < 0:
                raise ValidationError(
                    self.env._(
                        "The tare must be positive. Current value: %(value)s",
                        value=record.tare,
                    )
                )

    # -------------------------------------------------------------------------
    # Actions
    # -------------------------------------------------------------------------

    @api.model
    def _generate_next_barcode(self):
        """Generate the next valid EAN13 barcode with the 049 prefix.

        Uses a SQL sequence to avoid race conditions when several sessions
        create containers simultaneously.
        """
        self.env.cr.execute("SELECT nextval('pos_container_barcode_seq')")
        num = self.env.cr.fetchone()[0]

        barcode_12 = "049" + str(num).zfill(9)
        check_digit = self._compute_ean13_check_digit(barcode_12)
        return barcode_12 + str(check_digit)

    def action_generate_barcode(self):
        """Action to regenerate a valid barcode."""
        for record in self:
            record.barcode = self._generate_next_barcode()
        return True

    @api.model_create_multi
    def create(self, vals_list):
        """Auto-generate the barcode when not provided."""
        for vals in vals_list:
            if not vals.get("barcode"):
                vals["barcode"] = self._generate_next_barcode()
        return super().create(vals_list)

    # -------------------------------------------------------------------------
    # POS Data Loading
    # -------------------------------------------------------------------------

    @api.model
    def _load_pos_data_domain(self, data):
        """Load all containers into the POS."""
        return []

    @api.model
    def _load_pos_data_fields(self, config_id):
        """Fields to load into the POS."""
        return ["id", "name", "barcode", "tare", "deposit_amount", "state"]
