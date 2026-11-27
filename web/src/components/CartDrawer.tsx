import { Minus, Plus, ShoppingCart, Trash2, X } from 'lucide-react';
import type { CartItem } from '../types/models';
import { formatMoney } from '../utils/whatsapp';

interface CartDrawerProps {
  open: boolean;
  items: CartItem[];
  deliveryCost: number;
  currency: string;
  onClose: () => void;
  onUpdateQty: (productId: string, delta: number) => void;
  onRemoveItem: (productId: string) => void;
  onCheckout: () => void;
}

export function CartDrawer({
  open,
  items,
  deliveryCost,
  currency,
  onClose,
  onUpdateQty,
  onRemoveItem,
  onCheckout
}: CartDrawerProps) {
  if (!open) return null;

  const subtotal = items.reduce((sum, i) => sum + i.product.price * i.quantity, 0);
  const total = subtotal + (items.length > 0 ? deliveryCost : 0);

  return (
    <div className="backdrop drawer-backdrop" onClick={onClose}>
      <aside className="drawer" onClick={(e) => e.stopPropagation()} aria-label="Carrito">
        <div
          style={{
            padding: '16px 20px',
            borderBottom: '1px solid #e8e3da',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            background: '#fff'
          }}
        >
          <h3 style={{ fontSize: '1.25rem' }}>
            Tu Pedido ({items.reduce((s, i) => s + i.quantity, 0)})
          </h3>
          <button type="button" onClick={onClose} aria-label="Cerrar carrito">
            <X size={20} />
          </button>
        </div>

        <div style={{ flex: 1, overflowY: 'auto', padding: '16px' }}>
          {items.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '48px 16px', color: '#6f7a74' }}>
              <ShoppingCart size={44} style={{ margin: '0 auto 12px', opacity: 0.4 }} />
              <p style={{ fontWeight: 600, color: '#15201b' }}>Tu pedido está vacío</p>
              <p style={{ fontSize: '0.88rem' }}>
                Agrega platos de la carta para calcular tu total.
              </p>
            </div>
          ) : (
            <div style={{ display: 'grid', gap: '10px' }}>
              {items.map((item) => (
                <div
                  key={item.product.id}
                  style={{
                    background: '#fff',
                    border: '1px solid #e8e3da',
                    borderRadius: '14px',
                    padding: '12px',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '12px'
                  }}
                >
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <strong style={{ display: 'block', fontSize: '0.92rem' }}>
                      {item.product.name}
                    </strong>
                    <span style={{ fontSize: '0.8rem', color: '#6f7a74' }}>
                      {formatMoney(item.product.price, currency)} c/u
                    </span>
                    <div
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '8px',
                        marginTop: '8px',
                        background: '#fbf8f3',
                        border: '1px solid #e8e3da',
                        borderRadius: '999px',
                        padding: '3px 8px'
                      }}
                    >
                      <button
                        type="button"
                        onClick={() => onUpdateQty(item.product.id, -1)}
                        aria-label="Restar"
                      >
                        <Minus size={13} />
                      </button>
                      <strong style={{ fontSize: '0.84rem' }}>{item.quantity}</strong>
                      <button
                        type="button"
                        onClick={() => onUpdateQty(item.product.id, 1)}
                        aria-label="Sumar"
                      >
                        <Plus size={13} />
                      </button>
                    </div>
                  </div>

                  <div style={{ textAlign: 'right' }}>
                    <div
                      className="font-serif"
                      style={{ fontWeight: 700, color: '#12362a', marginBottom: '6px' }}
                    >
                      {formatMoney(item.product.price * item.quantity, currency)}
                    </div>
                    <button
                      type="button"
                      onClick={() => onRemoveItem(item.product.id)}
                      style={{ color: '#c0392b' }}
                      aria-label="Quitar plato"
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {items.length > 0 && (
          <div
            style={{
              padding: '16px 20px',
              background: '#fff',
              borderTop: '1px solid #e8e3da'
            }}
          >
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                fontSize: '0.88rem',
                marginBottom: '6px'
              }}
            >
              <span style={{ color: '#6f7a74' }}>Subtotal</span>
              <strong>{formatMoney(subtotal, currency)}</strong>
            </div>
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                fontSize: '0.88rem',
                marginBottom: '10px'
              }}
            >
              <span style={{ color: '#6f7a74' }}>Domicilio (aprox.)</span>
              <strong>{formatMoney(deliveryCost, currency)}</strong>
            </div>
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                borderTop: '1px solid #e8e3da',
                paddingTop: '10px',
                marginBottom: '14px'
              }}
            >
              <strong>Total estimado</strong>
              <span
                className="font-serif"
                style={{ fontSize: '1.25rem', fontWeight: 700, color: '#12362a' }}
              >
                {formatMoney(total, currency)}
              </span>
            </div>

            <button
              type="button"
              className="btn btn-gold"
              style={{ width: '100%' }}
              onClick={onCheckout}
            >
              Finalizar pedido
            </button>
          </div>
        )}
      </aside>
    </div>
  );
}
