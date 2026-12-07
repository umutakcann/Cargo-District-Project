using System;
using CargoDistrict.Game.Platform;
using NUnit.Framework;

namespace CargoDistrict.Tests
{
    /// <summary>src/services/ads/AdPolicy.ts kurallarının C# karşılığı (web'deki adPolicy testleriyle aynı senaryolar).</summary>
    public class AdPolicyTests
    {
        const double NOW = 1_800_000_000_000;
        static string D(AdPolicyState st, bool tut = false, bool noAds = false, bool consent = true, bool ready = true, bool busy = false, double now = NOW)
            => AdPolicy.DecideInterstitial(st, tut, noAds, consent, ready, busy, now);

        [Test]
        public void BlocksInOrder()
        {
            var st = new AdPolicyState { activeSeconds = 3600 };
            Assert.AreEqual("no_ads_entitlement", D(st, noAds: true, tut: true));
            Assert.AreEqual("tutorial", D(st, tut: true));
            Assert.AreEqual("player_busy", D(st, busy: true));
            Assert.AreEqual("consent", D(st, consent: false));
            Assert.AreEqual("not_ready", D(st, ready: false));
            Assert.IsNull(D(st));
        }

        [Test]
        public void EarlySessionGapAndHourlyCap()
        {
            var st = new AdPolicyState { activeSeconds = 9 * 60 };
            Assert.AreEqual("early_session", D(st));
            st.activeSeconds = 20 * 60;
            AdPolicy.RecordInterstitial(st, NOW);
            st.activeSeconds += 7 * 60;
            Assert.AreEqual("gap", D(st));
            st.activeSeconds += 60;
            Assert.IsNull(D(st, now: NOW + 1000));
            AdPolicy.RecordInterstitial(st, NOW + 1000); st.activeSeconds += 8 * 60;
            AdPolicy.RecordInterstitial(st, NOW + 2000); st.activeSeconds += 8 * 60;
            Assert.AreEqual("hourly_cap", D(st, now: NOW + 3000));
            Assert.IsNull(D(st, now: NOW + 3_600_001));
        }

        [Test]
        public void RewardedCooldownAndDailyCap()
        {
            var st = new AdPolicyState { activeSeconds = 3600 };
            var day = new DateTime(2026, 12, 7, 10, 0, 0);
            AdPolicy.RecordRewarded(st, day);
            Assert.AreEqual("after_rewarded", D(st));
            for (var i = 1; i < AdPolicy.REWARDED_MAX_PER_DAY; i++) AdPolicy.RecordRewarded(st, day);
            Assert.IsFalse(AdPolicy.CanOfferRewarded(st, day));
            Assert.IsTrue(AdPolicy.CanOfferRewarded(st, day.AddDays(1)));
        }

        [Test]
        public void ActiveTimeIsClampedPerTick()
        {
            var st = new AdPolicyState();
            AdPolicy.AddActive(st, 30); AdPolicy.AddActive(st, -5); AdPolicy.AddActive(st, 0.5);
            Assert.AreEqual(1.5, st.activeSeconds, 1e-9);
        }
    }
}
