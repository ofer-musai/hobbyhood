using System.Text.Json;

namespace BaseWebApp.Server.InfrastructureServices;

// Shared by JSON and the database so enum values keep their existing lowercase wire/storage names.
public static class EnumNames
{
    public static readonly JsonNamingPolicy Policy = JsonNamingPolicy.KebabCaseLower;

    public static string ToName<T>(T value) where T : struct, Enum => Policy.ConvertName(value.ToString());

    public static T Parse<T>(string name) where T : struct, Enum =>
        Enum.GetValues<T>().First(value => ToName(value) == name);
}
