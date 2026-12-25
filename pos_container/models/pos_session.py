from odoo import api, models


class PosSession(models.Model):
    _inherit = "pos.session"

    @api.model
    def _load_pos_data_models(self, config_id):
        """Add pos.container to the models loaded into the POS."""
        models = super()._load_pos_data_models(config_id)
        models.append("pos.container")
        return models
