using System.Collections.Concurrent;
using System.Runtime.CompilerServices;
using System.Threading.Channels;

namespace Supergen.API.Services
{
    public sealed record CatalogChangeEvent(string Name, string Id);

    public sealed class CatalogChangeNotifier
    {
        private readonly ConcurrentDictionary<Guid, Channel<CatalogChangeEvent>> _subscribers = new();

        public void NotifyCatalogChanged()
        {
            Notify("catalog-changed");
        }

        public void NotifyCompetitionChanged()
        {
            Notify("competition-changed");
        }

        public void NotifyOrderChanged()
        {
            Notify("order-changed");
        }

        public void NotifyPartnerChanged()
        {
            Notify("partner-changed");
        }

        public void NotifySponsorshipChanged()
        {
            Notify("sponsorship-changed");
        }

        private void Notify(string name)
        {
            var change = new CatalogChangeEvent(
                name,
                DateTimeOffset.UtcNow.ToUnixTimeMilliseconds().ToString());
            foreach (var subscriber in _subscribers.Values)
            {
                subscriber.Writer.TryWrite(change);
            }
        }

        public async IAsyncEnumerable<CatalogChangeEvent> Subscribe(
            [EnumeratorCancellation] CancellationToken cancellationToken)
        {
            var id = Guid.NewGuid();
            var channel = Channel.CreateBounded<CatalogChangeEvent>(new BoundedChannelOptions(8)
            {
                FullMode = BoundedChannelFullMode.DropOldest,
                SingleReader = true,
                SingleWriter = false
            });

            _subscribers[id] = channel;

            try
            {
                await foreach (var eventId in channel.Reader.ReadAllAsync(cancellationToken))
                {
                    yield return eventId;
                }
            }
            finally
            {
                _subscribers.TryRemove(id, out _);
                channel.Writer.TryComplete();
            }
        }
    }
}
