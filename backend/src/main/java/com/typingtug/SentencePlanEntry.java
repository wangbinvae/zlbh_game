package com.typingtug;

final class SentencePlanEntry {
  final long categoryId, sentenceId;
  final String content;
  SentencePlanEntry(long categoryId, long sentenceId, String content) {
    this.categoryId = categoryId; this.sentenceId = sentenceId; this.content = content;
  }
}
