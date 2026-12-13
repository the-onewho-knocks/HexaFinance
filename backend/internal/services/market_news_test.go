package services

import (
	"strings"
	"testing"
)

func TestParseRSSNews(t *testing.T) {
	feed := `<rss><channel>
		<item><title>Stocks rise - Publisher</title><link>https://example.com/article</link><source>Publisher</source><pubDate>Thu, 10 Dec 2026 12:00:00 GMT</pubDate></item>
		<item><title>Stocks rise - Publisher</title><link>https://example.com/duplicate</link></item>
		<item><title>Bad article</title><link>javascript:void(0)</link></item>
		<item><title>Stock news</title><link>https://example.com/news</link></item>
	</channel></rss>`
	result, err := parseRSSNews(strings.NewReader(feed), "Fallback publisher")
	if err != nil {
		t.Fatal(err)
	}
	if len(result.Data) != 2 || result.Data[0].Title != "Stocks rise" || result.Data[0].Publisher != "Publisher" ||
		result.Data[0].PubDate != "2026-12-10T12:00:00Z" || result.Data[1].Publisher != "Fallback publisher" {
		t.Fatalf("unexpected feed: %+v", result.Data)
	}
}
