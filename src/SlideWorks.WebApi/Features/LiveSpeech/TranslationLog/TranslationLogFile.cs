namespace SlideWorks.WebApi.Features.LiveSpeech.TranslationLog;

public sealed record TranslationLogFile(byte[] Bytes, string ContentType, string FileName);
