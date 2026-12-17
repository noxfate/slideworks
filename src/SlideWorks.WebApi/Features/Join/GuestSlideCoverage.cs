using System.Text.Json.Serialization;

namespace SlideWorks.WebApi.Features.Join;

// How much of the deck's slides a guest language has translated (C6, D21): all of them, some, or none (the guest reads the
// primary's slides with a note). On the wire it is "all", "some" or "none".
[JsonConverter(typeof(JsonStringEnumConverter<GuestSlideCoverage>))]
public enum GuestSlideCoverage
{
    [JsonStringEnumMemberName("all")]
    All,

    [JsonStringEnumMemberName("some")]
    Some,

    [JsonStringEnumMemberName("none")]
    None,
}
