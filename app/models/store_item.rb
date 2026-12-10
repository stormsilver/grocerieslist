class StoreItem < ApplicationRecord
  belongs_to :account
  belongs_to :store, optional: true
  belongs_to :item

  before_validation :assign_order_at_end, if: :order_missing?

  private

  def order_missing?
    order.nil?
  end

  def assign_order_at_end
    store_items = StoreItem.where(account_id:, store_id:)
    self.order = (store_items.maximum(:order) || 0) + 1
  end
end
