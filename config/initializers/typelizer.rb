# frozen_string_literal: true

Typelizer.configure do |config|
  config.dirs = [Rails.root.join('app/resources')]

  config.writer(:default) do |writer|
    writer.output_dir = Rails.root.join('app/javascript/types/serializers')
    writer.verbatim_module_syntax = true
    writer.prefer_double_quotes = false
  end
end
