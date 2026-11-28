const http = require('../utils/http');
const base = process.env.ORDER_SERVICE_URL || 'http://localhost:8084/api/v1/orders';

const forward = (method, path, body = false) => async (req,res,next) => {
  try {
    const key = process.env.ORDER_INTERNAL_KEY;
    if (!key) return res.status(503).json({message:'Order service not configured'});
    const headers = {'X-Internal-Key':key,'X-User-Id':req.user.sub,'X-Role':req.user.groups.includes('Admin')?'Admin':'Customer'};
    if (body) {
      if (!req.get('Idempotency-Key')) return res.status(400).json({message:'Idempotency-Key required'});
      headers['Idempotency-Key']=req.get('Idempotency-Key');
    }
    const response = await http.request({method,url:base+path(req),headers,data:body?{items:req.body.items}:undefined,timeout:35000,validateStatus:s=>s<500});
    res.status(response.status).json(response.data);
  } catch(e) {next(e);}
};

exports.createOrder = forward('post', () => '', true);
exports.getOrders = forward('get', () => '');
exports.getAllOrders = forward('get', () => '/admin');
exports.getOrder = forward('get', r => '/' + encodeURIComponent(r.params.id));
exports.cancelOrder = forward('post', r => '/' + encodeURIComponent(r.params.id) + '/cancel');
exports.completeOrder = forward('post', r => '/' + encodeURIComponent(r.params.id) + '/complete');
