static class Check
{
    public static void Equal<T>(string scenario, T expected, T actual)
    {
        if (!EqualityComparer<T>.Default.Equals(expected, actual))
            throw new InvalidOperationException($"Check failed: {scenario}. Expected {expected}, got {actual}.");
    }
}
