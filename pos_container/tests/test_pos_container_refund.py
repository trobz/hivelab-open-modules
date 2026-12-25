from odoo.addons.point_of_sale.tests.common import TestPointOfSaleCommon


class TestPosContainerRefund(TestPointOfSaleCommon):
    """The backend refund flow must carry the tare/container data to the
    refund line. Weights stay positive magnitudes; only the qty is negated."""

    @classmethod
    def setUpClass(cls):
        super().setUpClass()
        cls.Container = cls.env["pos.container"]
        cls.container = cls.Container.create(
            {
                "name": "Bocal 500ml",
                "barcode": cls.Container._generate_next_barcode(),
                "tare": 0.250,
            }
        )
        cls.weighed_product = cls.env["product.product"].create(
            {
                "name": "Bulk Rice",
                "available_in_pos": True,
                "list_price": 3.0,
                "taxes_id": False,
            }
        )

    def _create_order_with_container_line(self):
        self.pos_config.open_ui()
        session = self.pos_config.current_session_id
        order = self.PosOrder.create(
            {
                "company_id": self.env.company.id,
                "session_id": session.id,
                "partner_id": self.partner1.id,
                "pricelist_id": self.partner1.property_product_pricelist.id,
                "lines": [
                    (
                        0,
                        0,
                        {
                            "name": "OL/0001",
                            "product_id": self.weighed_product.id,
                            "price_unit": 3.0,
                            "qty": 2.0,
                            "price_subtotal": 6.0,
                            "price_subtotal_incl": 6.0,
                            "tare_weight": 0.250,
                            "tare_mode": "auto",
                            "gross_weight": 2.250,
                            "gross_weight_mode": "auto",
                            "container_id": self.container.id,
                        },
                    ),
                ],
                "amount_total": 6.0,
                "amount_tax": 0.0,
                "amount_paid": 0.0,
                "amount_return": 0.0,
            }
        )
        order._compute_prices()
        return order

    def test_refund_line_carries_container_and_tare(self):
        order = self._create_order_with_container_line()
        line = order.lines

        refund = self.PosOrder.browse(order.refund()["res_id"])
        refund_line = refund.lines

        self.assertEqual(len(refund_line), 1)
        self.assertEqual(refund_line.qty, -2.0, "Refund qty should be negated")
        self.assertEqual(
            refund_line.container_id,
            line.container_id,
            "Container must be carried to the refund line",
        )
        self.assertEqual(refund_line.tare_weight, 0.250, "Tare must be carried over")
        self.assertEqual(refund_line.tare_mode, "auto")
        self.assertEqual(refund_line.gross_weight_mode, "auto")
        self.assertEqual(
            refund_line.gross_weight,
            2.250,
            "Gross weight stays a positive magnitude on the refund line",
        )

    def test_refund_line_without_container(self):
        """A plain line (no container/tare) refunds with zeroed weighing."""
        self.pos_config.open_ui()
        session = self.pos_config.current_session_id
        order = self.PosOrder.create(
            {
                "company_id": self.env.company.id,
                "session_id": session.id,
                "partner_id": self.partner1.id,
                "pricelist_id": self.partner1.property_product_pricelist.id,
                "lines": [
                    (
                        0,
                        0,
                        {
                            "name": "OL/0001",
                            "product_id": self.weighed_product.id,
                            "price_unit": 3.0,
                            "qty": 1.0,
                            "price_subtotal": 3.0,
                            "price_subtotal_incl": 3.0,
                        },
                    ),
                ],
                "amount_total": 3.0,
                "amount_tax": 0.0,
                "amount_paid": 0.0,
                "amount_return": 0.0,
            }
        )
        order._compute_prices()

        refund = self.PosOrder.browse(order.refund()["res_id"])
        refund_line = refund.lines

        self.assertFalse(refund_line.container_id)
        self.assertEqual(refund_line.tare_weight, 0.0)
        self.assertEqual(refund_line.gross_weight, 0.0)
