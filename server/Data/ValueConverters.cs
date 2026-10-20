using BaseWebApp.Server.InfrastructureServices;
using Microsoft.EntityFrameworkCore.Storage.ValueConversion;

namespace BaseWebApp.Server.Data;

// SQLite drops DateTimeKind on read.
public class UtcDateTimeConverter() : ValueConverter<DateTime, DateTime>(value => value, value => DateTime.SpecifyKind(value, DateTimeKind.Utc));

public class EnumNameConverter<T>() : ValueConverter<T, string>(value => EnumNames.ToName(value), name => EnumNames.Parse<T>(name))
    where T : struct, Enum;
