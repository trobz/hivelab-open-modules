This module adds the management of reusable containers to the Point of Sale,
to sell products in bulk without having to compute the tare of the container
manually.

Each container is identified by an EAN13 barcode (049 prefix) and stores its
tare weight and an optional deposit amount. Scanning a container in the POS
automatically deducts its tare from the weighed product, and adds a deposit
line when the container has a deposit amount.
