/// Structured exception raised by [ApiClient] when an HTTP or network request fails.
class ApiException implements Exception {
  final int statusCode;
  final String message;
  final bool isNetworkError;

  const ApiException({
    required this.statusCode,
    required this.message,
    this.isNetworkError = false,
  });

  bool get isUnauthorized => statusCode == 401;
  bool get isForbidden => statusCode == 403;
  bool get isRateLimited => statusCode == 429;

  @override
  String toString() => message;
}
