import { ApiProperty } from '@nestjs/swagger';
import { IsArray, IsEnum, IsNotEmpty, IsString } from 'class-validator';
import { ParameterDataType } from 'nakar-core/scenario';

export class UpdateScenarioQueryParameterEntryDto {
  @ApiProperty()
  @IsString()
  public id!: string;

  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  public identifier!: string;

  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  public title!: string;

  @ApiProperty()
  @IsString()
  public defaultValue!: string;

  @ApiProperty({ enum: ParameterDataType })
  @IsEnum(ParameterDataType)
  public dataType!: ParameterDataType;

  @ApiProperty({ type: String, isArray: true })
  @IsString({ each: true })
  @IsNotEmpty({ each: true })
  @IsArray()
  public allowedLabels!: string[];
}
