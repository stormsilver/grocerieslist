# frozen_string_literal: true

# Serializes Store records for the API and generates the Store TypeScript type.
class StoreResource < ApplicationResource
  typelize_from Store

  attributes :id, :created_at, :updated_at, :lock_version, :name
end
