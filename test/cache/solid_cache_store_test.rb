require 'test_helper'

class SolidCacheStoreTest < ActiveSupport::TestCase
  test 'shares cache values across store instances without adding cache tables to the primary database' do
    writer = build_store
    reader = build_store

    writer.write('shared-entry', 'cached value')

    assert_equal 'cached value', reader.read('shared-entry')
    assert_not ActiveRecord::Base.connection.data_source_exists?('solid_cache_entries')
  ensure
    writer&.clear
  end

  test 'expires entries after their configured lifetime' do
    store = build_store
    store.write('expiring-entry', 'temporary value', expires_in: 0.01.seconds)

    sleep 0.02

    assert_nil store.read('expiring-entry')
  ensure
    store&.clear
  end

  test 'clear removes stored cache entries' do
    store = build_store
    store.write('entry-to-clear', 'value')

    store.clear

    assert_nil store.read('entry-to-clear')
  ensure
    store&.clear
  end

  private

  def build_store
    ActiveSupport::Cache.lookup_store(:solid_cache_store, namespace: 'solid-cache-store-test')
  end
end
