export const archivedOrderCards = rows => rows.map(r=>({
        id:'history-'+(r.orderId||r.number),orderNumber:r.orderNumber||r.number,receiptId:r.number,createdAt:r.orderDate||r.date,
        fulfillmentStatus:r.fulfillmentStatus,
        totalPrice:r.paid/100,status:'approved',remainingBalance:0,
        items:r.items.map(l=>({name:l.title,quantity:l.qty,unitPrice:l.unit/100,isPrebook:false,image:l.image,productId:l.productId}))
 }));
