# frozen_string_literal: true

source 'https://rubygems.org'

ruby '4.0.10'

# Bundle edge Rails instead: gem "rails", github: "rails/rails", branch: "main"
gem 'rails', '~> 8.1.4'

# The original asset pipeline for Rails [https://github.com/rails/sprockets-rails]
gem 'sprockets-rails'

# Use Rails' built-in SQLite adapter and database-backed cache/cable stores
gem 'solid_cable'
gem 'solid_cache'
gem 'sqlite3', '~> 2.10.2'

# Use the Puma web server [https://github.com/puma/puma]
gem 'puma', '>= 8.0'

# Bundle and transpile JavaScript [https://github.com/rails/jsbundling-rails]
gem 'jsbundling-rails'

# Bundle and process CSS [https://github.com/rails/cssbundling-rails]
gem 'cssbundling-rails'

# Serialize JSON APIs and generate TypeScript types
gem 'alba', '>= 4.0'
gem 'typelizer', '>= 0.15.0'

# Windows does not include zoneinfo files, so bundle the tzinfo-data gem
gem 'tzinfo-data', platforms: %i[windows jruby]

# Reduces boot times through caching; required in config/boot.rb
gem 'bootsnap', require: false

gem 'amazing_print', '>= 3.0'

group :development, :test do
  # See https://guides.rubyonrails.org/debugging_rails_applications.html#debugging-with-the-debug-gem
  gem 'debug', platforms: %i[mri windows]
end

group :test do
  gem 'simplecov', require: false
end

group :development do
  # Use console on exceptions pages [https://github.com/rails/web-console]
  gem 'web-console'

  # Add speed badges [https://github.com/MiniProfiler/rack-mini-profiler]
  # gem "rack-mini-profiler"

  # Speed up commands on slow machines / big apps [https://github.com/rails/spring]
  # gem "spring"
  gem 'dockerfile-rails', '>= 1.7.10'

  # gem 'derailed_benchmarks', github: 'zombocom/derailed_benchmarks', branch: 'main'
  gem 'rubocop', '~> 1.93'
end

# group :test do
#   # Use system testing [https://guides.rubyonrails.org/testing.html#system-testing]
#   gem "capybara"
#   gem "selenium-webdriver"
# end
