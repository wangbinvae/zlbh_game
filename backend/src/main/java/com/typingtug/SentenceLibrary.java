package com.typingtug;

import java.util.Arrays;
import java.util.List;
import java.util.concurrent.ThreadLocalRandom;

final class SentenceLibrary {
  private static final List<String> SENTENCES = Arrays.asList(
      "清晨的操场上，同学们认真整理比赛器材并检查绳结。",
      "午后的教室里，伙伴们安静核对实验记录与数据。",
      "周末的社区中，志愿者细心清扫公共花园和步道。",
      "傍晚的图书馆里，读者有序归还借阅图书与资料。",
      "课后的走廊上，小组成员专注讨论项目方案和进度。",
      "雨后的校园里，学生开心观察新生植物和水珠。",
      "清晨的食堂前，工作人员耐心准备健康早餐和饮品。",
      "午间的活动室里，孩子们合作完成拼图游戏和挑战。",
      "周末的展馆内，参观者缓慢欣赏历史作品与说明。",
      "傍晚的操场边，队员们积极练习接力配合与节奏。"
  );
  static String sentenceFor(String team, int index) {
    return SENTENCES.get(index % SENTENCES.size());
  }
  static String randomSentence(String team, int ignoredIndex) { return SENTENCES.get(ThreadLocalRandom.current().nextInt(SENTENCES.size())); }
  static List<String> sentences() { return SENTENCES; }
  private SentenceLibrary() { }
}
