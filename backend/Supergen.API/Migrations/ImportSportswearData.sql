SET QUOTED_IDENTIFIER ON;

SET ANSI_NULLS ON;

SET ANSI_PADDING ON;

SET ANSI_WARNINGS ON;

SET ARITHABORT ON;

SET CONCAT_NULL_YIELDS_NULL ON;

SET NUMERIC_ROUNDABORT OFF;

SET NOCOUNT ON;

SET XACT_ABORT ON;

-- Verify target database.
IF DB_NAME() <> N'SupergenDB'
    BEGIN
        RAISERROR ('Run this import while connected to SupergenDB.', 16, 1);
        RETURN;
    END

-- Verify source database.
IF DB_ID(N'SupergenSportswearDb') IS NULL
    BEGIN
        RAISERROR ('SupergenSportswearDb was not found.', 16, 1);
        RETURN;
    END

-- Verify target schema.
IF OBJECT_ID(N'dbo.Kits', N'U') IS NULL
   OR COL_LENGTH(N'dbo.Kits', N'LegacySportswearId') IS NULL
   OR OBJECT_ID(N'dbo.KitCategories', N'U') IS NULL
   OR COL_LENGTH(N'dbo.KitCategories', N'LegacySportswearId') IS NULL
   OR OBJECT_ID(N'dbo.SportswearPurchaseRequests', N'U') IS NULL
    BEGIN
        RAISERROR ('Apply the Sportswear migration before importing.', 16, 1);
        RETURN;
    END

-- Check duplicate source category names.
IF EXISTS (SELECT   1
           FROM     [SupergenSportswearDb].dbo.Categories
           GROUP BY UPPER(Name COLLATE DATABASE_DEFAULT)
           HAVING   COUNT(*) > 1)
    BEGIN
        RAISERROR ('Duplicate legacy category names found.', 16, 1);
        RETURN;
    END

-- Check conflicting category mappings.
IF EXISTS (SELECT 1
           FROM   [SupergenSportswearDb].dbo.Categories AS source
                  INNER JOIN
                  dbo.KitCategories AS target
                  ON UPPER(target.Name) = UPPER(source.Name COLLATE DATABASE_DEFAULT)
           WHERE  target.LegacySportswearId IS NOT NULL
                  AND target.LegacySportswearId <> source.Id)
    BEGIN
        RAISERROR ('A category is already linked to another legacy category.', 16, 1);
        RETURN;
    END

BEGIN TRY
    BEGIN TRANSACTION;
    -- Link existing categories.
    UPDATE target
    SET    target.LegacySportswearId = source.Id
    FROM   dbo.KitCategories AS target
           INNER JOIN
           [SupergenSportswearDb].dbo.Categories AS source
           ON UPPER(target.Name) = UPPER(source.Name COLLATE DATABASE_DEFAULT)
    WHERE  target.LegacySportswearId IS NULL
           AND NOT EXISTS (SELECT 1
                           FROM   dbo.KitCategories AS mapped
                           WHERE  mapped.LegacySportswearId = source.Id);
    -- Insert missing categories.
    INSERT INTO dbo.KitCategories (
        Name,
        Description,
        IsActive,
        LegacySportswearId
    )
    SELECT source.Name,
           source.Description,
           source.IsActive,
           source.Id
    FROM   [SupergenSportswearDb].dbo.Categories AS source
    WHERE  NOT EXISTS (SELECT 1
                       FROM   dbo.KitCategories AS mapped
                       WHERE  mapped.LegacySportswearId = source.Id)
           AND NOT EXISTS (SELECT 1
                           FROM   dbo.KitCategories AS existing
                           WHERE  UPPER(existing.Name) = UPPER(source.Name COLLATE DATABASE_DEFAULT));
    IF EXISTS (SELECT 1
               FROM   [SupergenSportswearDb].dbo.Categories AS source
               WHERE  NOT EXISTS (SELECT 1
                                  FROM   dbo.KitCategories AS target
                                  WHERE  target.LegacySportswearId = source.Id))
        BEGIN
            RAISERROR ('Not all categories were imported.', 16, 1);
        END
    -- Check ambiguous product matches.
    IF EXISTS (SELECT   source.Id
               FROM     [SupergenSportswearDb].dbo.Products AS source
                        INNER JOIN
                        dbo.KitCategories AS category
                        ON category.LegacySportswearId = source.CategoryId
                        INNER JOIN
                        dbo.Kits AS kit
                        ON kit.CategoryId = category.Id
                           AND UPPER(kit.Name) = UPPER(source.Name COLLATE DATABASE_DEFAULT)
               WHERE    kit.LegacySportswearId IS NULL
               GROUP BY source.Id
               HAVING   COUNT(*) > 1)
        BEGIN
            RAISERROR ('A legacy product matches multiple target kits.', 16, 1);
        END
    -- Link existing products.
    UPDATE kit
    SET    kit.LegacySportswearId = source.Id
    FROM   dbo.Kits AS kit
           INNER JOIN
           dbo.KitCategories AS category
           ON category.Id = kit.CategoryId
           INNER JOIN
           [SupergenSportswearDb].dbo.Products AS source
           ON source.CategoryId = category.LegacySportswearId
              AND UPPER(kit.Name) = UPPER(source.Name COLLATE DATABASE_DEFAULT)
    WHERE  kit.LegacySportswearId IS NULL
           AND NOT EXISTS (SELECT 1
                           FROM   dbo.Kits AS mapped
                           WHERE  mapped.LegacySportswearId = source.Id);
    -- Insert missing products.
    -- Legacy database does not contain price or stock values.
    INSERT INTO dbo.Kits (
        Name,
        Description,
        Price,
        StockQuantity,
        ImagePath,
        IsAvailable,
        IsPublished,
        CategoryId,
        CreatedAt,
        UpdatedAt,
        LegacySportswearId
    )
    SELECT source.Name,
           source.Description,
           0,
           0,
           source.ImageUrl,
           source.IsActive,
           source.IsActive,
           category.Id,
           SYSUTCDATETIME(),
           NULL,
           source.Id
    FROM   [SupergenSportswearDb].dbo.Products AS source
           INNER JOIN
           dbo.KitCategories AS category
           ON category.LegacySportswearId = source.CategoryId
    WHERE  NOT EXISTS (SELECT 1
                       FROM   dbo.Kits AS mapped
                       WHERE  mapped.LegacySportswearId = source.Id);
    IF EXISTS (SELECT 1
               FROM   [SupergenSportswearDb].dbo.Products AS source
               WHERE  NOT EXISTS (SELECT 1
                                  FROM   dbo.Kits AS target
                                  WHERE  target.LegacySportswearId = source.Id))
        BEGIN
            RAISERROR ('Not all products were imported.', 16, 1);
        END
    -- Import purchase requests.
    INSERT INTO dbo.SportswearPurchaseRequests (
        CustomerName,
        Email,
        Phone,
        Organization,
        KitId,
        Quantity,
        PreferredSize,
        AdditionalRequirements,
        Status,
        CreatedAtUtc,
        LegacySportswearId
    )
    SELECT source.CustomerName,
           source.Email,
           source.Phone,
           source.Organization,
           kit.Id,
           source.Quantity,
           source.PreferredSize,
           source.AdditionalRequirements,
           source.Status,
           source.CreatedAtUtc,
           source.Id
    FROM   [SupergenSportswearDb].dbo.PurchaseRequests AS source
           INNER JOIN
           dbo.Kits AS kit
           ON kit.LegacySportswearId = source.ProductId
    WHERE  NOT EXISTS (SELECT 1
                       FROM   dbo.SportswearPurchaseRequests AS mapped
                       WHERE  mapped.LegacySportswearId = source.Id);
    IF EXISTS (SELECT 1
               FROM   [SupergenSportswearDb].dbo.PurchaseRequests AS source
               WHERE  NOT EXISTS (SELECT 1
                                  FROM   dbo.SportswearPurchaseRequests AS target
                                  WHERE  target.LegacySportswearId = source.Id))
        BEGIN
            RAISERROR ('Not all purchase requests were imported.', 16, 1);
        END
    COMMIT TRANSACTION;
END TRY
BEGIN CATCH
    IF XACT_STATE() <> 0
        BEGIN
            ROLLBACK;
        END
    -- Preserve the original SQL error details.
    DECLARE @ErrorMessage AS NVARCHAR (4000) = ERROR_MESSAGE();
    DECLARE @ErrorSeverity AS INT = ERROR_SEVERITY();
    DECLARE @ErrorState AS INT = ERROR_STATE();
    RAISERROR (@ErrorMessage, @ErrorSeverity, @ErrorState);
END CATCH

-- Display import counts.
SELECT (SELECT COUNT(*)
        FROM   [SupergenSportswearDb].dbo.Categories) AS SourceCategories,
       (SELECT COUNT(*)
        FROM   dbo.KitCategories
        WHERE  LegacySportswearId IS NOT NULL) AS ImportedCategories,
       (SELECT COUNT(*)
        FROM   [SupergenSportswearDb].dbo.Products) AS SourceProducts,
       (SELECT COUNT(*)
        FROM   dbo.Kits
        WHERE  LegacySportswearId IS NOT NULL) AS ImportedProducts,
       (SELECT COUNT(*)
        FROM   [SupergenSportswearDb].dbo.PurchaseRequests) AS SourcePurchaseRequests,
       (SELECT COUNT(*)
        FROM   dbo.SportswearPurchaseRequests
        WHERE  LegacySportswearId IS NOT NULL) AS ImportedPurchaseRequests;