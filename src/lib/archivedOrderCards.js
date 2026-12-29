export const archivedOrderCards = rows => rows.map(r=>({
        id:'history-'+(r.orderId||r.number),orderNumber:r.orderNumber||r.number,receiptId:r.number,createdAt:r.orderDate||r.date,
        fulfillmentStatus:r.fulfillmentStatus,
        totalPrice:r.paid/100,status:'approved',remainingBalance:(r.balancePaise || 0)/100,bookingType:r.openPreorder?"pre_order":"standard",
        items:r.items.map(l=>({name:l.title,quantity:l.qty,unitPrice:l.unit/100,isPrebook:Boolean(r.openPreorder),image:l.image,productId:l.productId}))
 }));
