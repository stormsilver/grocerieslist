# frozen_string_literal: true

# Base Alba serializer with camelCase JSON keys and Typelizer TypeScript type generation.
class ApplicationResource
  include Alba::Resource
  include Typelizer::DSL

  transform_keys :lower_camel
end
