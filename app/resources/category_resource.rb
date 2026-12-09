# frozen_string_literal: true

# Serializes Category records for the API and generates the Category TypeScript type.
class CategoryResource < ApplicationResource
  typelize_from Category

  attributes :id, :created_at, :updated_at, :lock_version, :name
end
