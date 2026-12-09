require 'test_helper'

class SolidCableAdapterTest < ActiveSupport::TestCase
  test 'delivers a broadcast to a subscriber through the SQLite-backed adapter' do
    channel = 'solid-cable-integration'
    server_config = ActionCable::Server::Configuration.new
    server_config.cable = { 'adapter' => 'solid_cable' }
    adapter = ActionCable::Server::Base.new(config: server_config).pubsub
    received = Queue.new
    payload = { type: 'items.updated', ids: [1, 2] }.to_json

    adapter.subscribe(channel, ->(message) { received << message })
    adapter.broadcast(channel, payload)

    assert_equal payload, Timeout.timeout(3) { received.pop }
  ensure
    adapter&.shutdown
    SolidCable::Message.where(channel: channel).delete_all if channel
  end
end
