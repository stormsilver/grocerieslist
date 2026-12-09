# frozen_string_literal: true

# Serializes Item records for the API and generates the Item TypeScript type.
class ItemResource < ApplicationResource
  typelize_from Item

  attributes :id, :created_at, :updated_at, :lock_version, :name, :needed, :category_id
end
