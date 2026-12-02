'use strict';

const blockedChineseLetterText = /去死(?!亡)|死全家|[杀殺]你全家|[打弄]死你|傻[逼比b]|[脑腦][残殘]|[操肏草]你[妈媽]|草泥[马馬]|[滚滾]蛋|垃圾狗/u;
const blockedEnglishLetterText = /\b(?:go die|kill yourself|fuck(?:s|ed|ers?|ing)?|motherfuck(?:ers?|ing)|assholes?|bitch(?:es)?)\b/u;

function isBlockedLetterText(text) {
  const normalized = text.normalize('NFKC').toLowerCase().replace(/\p{Default_Ignorable_Code_Point}/gu, '');
  const separators = /[\p{P}\p{S}\s]+/gu;
  return blockedChineseLetterText.test(normalized.replace(separators, ''))
    || blockedEnglishLetterText.test(normalized.replace(separators, ' '));
}

if (typeof module === 'object') module.exports = isBlockedLetterText;
