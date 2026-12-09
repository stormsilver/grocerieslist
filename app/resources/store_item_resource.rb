# frozen_string_literal: true

# Serializes StoreItem records for the API and generates the StoreItem TypeScript type.
class StoreItemResource < ApplicationResource
  typelize_from StoreItem

  attributes :id, :created_at, :updated_at, :lock_version, :store_id, :item_id, :order
end
