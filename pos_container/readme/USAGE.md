## Manage containers

Create and manage your containers under *Point of Sale > Configuration >
Containers*. Each container gets a unique EAN13 barcode (`049` prefix), a tare
weight, an optional deposit amount, and a status (*In Store* / *With
Customer*). Leave the barcode empty to let it be generated automatically.

![Container form](static/description/container_form.png)

## Weigh a bulk product with a container

Open a POS session and start weighing a bulk product. Associate a container in
one of two ways:

- **Scan** the container barcode (`049…`):

  ![Scan a container](static/description/pos_scan_container.png)

- Or open the **Containers** button and pick one from the list:

  ![Container list](static/description/pos_container_search.png)

The container tare is deducted from the measured weight. When no scale is
connected you can enter the gross weight and tare manually; the net weight is
computed automatically:

![Weighing with tare](static/description/pos_input_tare.png)

## Result on the order

The order line shows the gross weight, the deducted tare and the net weight.
If the container has a deposit amount, a separate **deposit line** (using the
configured deposit product) is added to the order:

![Order line with tare and deposit](static/description/pos_order_line.png)
