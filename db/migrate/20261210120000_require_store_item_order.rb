class RequireStoreItemOrder < ActiveRecord::Migration[7.1]
  def up
    StoreItem.where(order: nil).find_each do |store_item|
      siblings = StoreItem.where(account_id: store_item.account_id, store_id: store_item.store_id)
      store_item.update_column(:order, (siblings.maximum(:order) || 0) + 1)
    end

    change_column_null :store_items, :order, false
  end

  def down
    change_column_null :store_items, :order, true
  end
end
