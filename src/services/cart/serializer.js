const logger = require('../../utils/logger');

/**
 * Cart serialization service.
 * Handles deep copy and validation of cart objects for checkout.
 */

function serializeCart(cart) {
  try {
    // Deep clone the cart to avoid mutation during checkout processing
    const serialized = structuredClone(cart);

    // Strip internal fields
    delete serialized._meta;
    delete serialized._lastSyncedAt;

    // Normalize item quantities
    serialized.items = serialized.items.map(item => ({
      ...item,
      quantity: Math.max(1, Math.round(item.quantity)),
      price: Math.round(item.price * 100) / 100,
    }));

    return serialized;
  } catch (err) {
    logger.error('Cart serialization failed', { error: err.message, cartId: cart?.id });
    return null;
  }
}

function deserializeCart(data) {
  if (!data || !data.items) return null;
  return {
    ...data,
    _meta: { deserializedAt: Date.now() },
    total: data.items.reduce((sum, item) => sum + (item.price * item.quantity), 0),
  };
}

function validateCartStructure(cart) {
  if (!cart || !Array.isArray(cart.items)) return false;
  if (cart.items.length === 0) return false;
  return cart.items.every(item =>
    item.id && typeof item.price === 'number' && typeof item.quantity === 'number'
  );
}

module.exports = { serializeCart, deserializeCart, validateCartStructure };
